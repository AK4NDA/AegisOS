# 0004. Sign in, MFA challenge and logout

**Date**: 2026-12-29
**Status**: In Progress

## Summary

This spec turns the placeholder auth routes into the real sign in flow: a login form, the six digit MFA challenge, and correct logout behavior, all wired to the typed auth endpoints from spec 0003. It settles how the short lived MFA pending token is held (memory only), how lockout and rate limit countdowns are shown, and how every failure lands as an inline state instead of a crash. The MFA enrollment screen itself stays with feature 5; this spec only routes unenrolled users to it.

## Requirements

**User stories**:

- As an officer, admin, or auditor, I want to sign in with my username and password so I can reach my role surface.
- As a user with MFA, I want a clear six digit challenge so I can finish signing in.
- As any user, I want lockout and rate limit states explained with a countdown so I know when to retry.
- As any user, I want logout to fully clear my session so the next person at this browser starts clean.

**Acceptance criteria** (the contract, each criterion is IDed and independently checkable):

- **AC-1**: `/login` renders username and password fields with labels; submit is disabled while the login request is in flight and when either field is empty; a 401 response shows the inline message "Invalid username or password" without indicating which field was wrong; no password complexity rule is enforced client side.
- **AC-2**: A successful login routes by result: `mfa_required: true` stores the pending token and navigates to `/mfa`; a `UserProfile` with `mfa_enrolled: false` navigates to `/mfa/enroll`; any other profile calls `acceptProfile` and navigates to `landingPathFor(role)` (`/vault`, `/users`, `/audit`, `/profile` fallback).
- **AC-3**: A 429 response whose parsed `reason` is `locked` shows a live countdown computed from `retryAfterSeconds` minus elapsed time since `receivedAt`, disables the form until it reaches zero, then re-enables it. The countdown is component scoped: it resets if the component remounts, which is acceptable because the server re-enforces the lockout on the next attempt. Missing, zero, or negative `retryAfterSeconds` clamps the countdown to zero (form stays enabled).
- **AC-4**: A 429 without the `locked` reason shows a backoff message and disables the form for a fixed five seconds; no automatic retry ever happens on any 429.
- **AC-5**: A network failure (`status: 0`) or any unexpected error during login or MFA submit shows an inline form error (string key `auth.networkError` for network failures) and leaves the form usable; the app never white screens.
- **AC-6**: `/mfa` renders a single six digit input (`inputMode="numeric"`, digits only, paste of six digits also submits) that auto submits when the value reaches six digits, shows the pending token remaining lifetime as a countdown from the login `expires_in` (clamped at zero when missing), clears the input and shows an inline error on a wrong code without showing an attempt counter, offers a "use a different account" action that discards the pending token and returns to `/login`, and on pending token expiry navigates to `/login` with an inline notice delivered once through router location state (`location.state.notice === 'mfa_expired'`, read by the login component on mount).
- **AC-7**: A successful MFA verify calls `acceptProfile` and navigates to `landingPathFor(role)`; a 401 shows the inline wrong code error and clears the input; a 429 `locked` shows the same countdown behavior as AC-3; a 429 rate limit behaves as AC-4.
- **AC-8**: Logout calls `POST /v1/auth/logout`, then clears all client session state atomically: marks anonymous, bumps the session epoch (invalidating the step up grant), and clears the entire query cache, then navigates to `/login`. `useSignOut` owns the navigation (the shell's explicit `navigate('/login')` call is removed to avoid a double navigation). `clearSessionState` in `src/presentation/session.ts` is modified in place for this. If the logout call itself fails, local state is still cleared.
- **AC-9**: The MFA pending token lives only in module memory inside a dedicated holder `src/infrastructure/pending-auth.ts` with `setPendingAuth`, `getPendingAuth` (lazy expiry: cleared on read, no notification), `clearPendingAuth`, and `subscribePendingAuth(listener)` returning an unsubscribe function, mirroring `src/infrastructure/session.ts` with no epoch tagging; it is never written to `localStorage`, `sessionStorage`, or any cookie readable by JS; it is cleared on verify success, on expiry, on "use a different account", on logout, on any session teardown including a global 401 dispatch, and when a new login attempt begins.
- **AC-10**: While a session bootstrap is `unknown` the auth screens show their normal form only when appropriate per the existing guards; an already active session visiting `/login` or `/mfa` is redirected to the role landing route (existing `GuestOnly` behavior, kept intact).
- **AC-11**: All new user facing copy lives in `src/strings.ts`; every input has an associated label; error messages are announced via `aria-live`; both screens are fully keyboard operable at WCAG AA.

## Decision

**Chosen option**: Option 2: dedicated pending token holder plus derived countdowns on plain React forms

The login and MFA screens are built as real components on the existing design system primitives and the typed auth endpoints from spec 0003. A small pending token holder in `src/infrastructure/` mirrors the step up grant pattern (memory only, subscribe/notify, cleared on every exit path). Lockout and rate limit timing derives from `ApiError.receivedAt` plus `retryAfterSeconds`, so no deadline state can drift. Forms use plain React state; no form library is added.

**Implementation skills**: `react` (`thongdn-it/react-agent-skills`, `.agents/skills/react/`) · `tanstack-query` (`thongdn-it/react-agent-skills`, `.agents/skills/tanstack-query/`) · `vitest` (`thongdn-it/react-agent-skills`, `.agents/skills/vitest/`) · `msw` (`thongdn-it/react-agent-skills`, `.agents/skills/msw/`)

## Feature design

**Data model sketch** (client side only, no persistence):

- `PendingAuth`: `{ token: string; expiresAt: number }`, a single slot in a new module `src/infrastructure/pending-auth.ts` with `setPendingAuth`, `getPendingAuth` (returns null when expired, clearing lazily on read without notifying listeners), `clearPendingAuth`, `subscribePendingAuth(listener)` returning an unsubscribe function, mirroring `src/infrastructure/session.ts` with no epoch tagging. Also exports `RATE_LIMIT_BACKOFF_SECONDS = 5`.
- `LoginResult`: existing union from spec 0003 (`UserProfile | { mfa_required: true; pending_token: string; expires_in: number }`).
- `MfaChallengeState` (component local): `{ code: string; error: ApiError | null }`. The countdown deadline is derived per render from the stored error's `receivedAt`/`retryAfterSeconds`, never stored as a separate timestamp.
- `LoginFormState` (component local): `{ username: string; password: string; submitting: boolean; error: ApiError | null }` with the same derived countdown rule.
- Double submit protection is the `submitting` disabled flag only; a remounted component gets fresh state, so no abort controller or request guard is added unless testing proves one necessary.

**State transitions**:

- Pending token: absent → held (login returns `mfa_required`) → absent (verify success, expiry, "use a different account", logout, or a new login submit). Expiry checked on every read against `expiresAt`.
- Login submit: idle → submitting → routed (mfa pending / enroll / landing) or error state shown inline.
- MFA submit: idle → submitting → landing, or inline error.
- Pending expiry detection: the MFA component ticks on its countdown interval and calls `getPendingAuth()`; a null return triggers navigation to `/login` with `location.state.notice = 'mfa_expired'`.
- Lockout: error received → countdown derived from the stored error's fields → form disabled until `receivedAt + retryAfterSeconds` passes → re-enabled; the whole state is component scoped.

**API surface** (all already typed in `src/infrastructure/api/auth.ts`, no new endpoints):

| Endpoint           | Method | Key inputs              | Key outputs                  | Auth           | Key errors                                          |
| ------------------ | ------ | ----------------------- | ---------------------------- | -------------- | --------------------------------------------------- |
| `/auth/login`      | POST   | `username`, `password`  | `UserProfile` or MFA pending | anon           | 401 invalid credentials, 429 locked, 429 rate limit |
| `/auth/mfa/verify` | POST   | `pending_token`, `code` | `UserProfile`                | anon (pending) | 401 wrong code, 429 locked, 429 rate limit          |
| `/auth/logout`     | POST   | none                    | 204                          | session        | 401                                                 |
| `/auth/me`         | GET    | none                    | `UserProfile`                | session        | 401                                                 |

**Value sourcing**:

| Action                    | Value produced / displayed                                         | Source                                                                                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login success route       | target path                                                        | `LoginResult` shape plus `UserProfile.role` via `landingPathFor` (spec 0003)                                                                                                                |
| MFA pending lifetime      | countdown seconds                                                  | `LoginResult.expires_in` stored as `expiresAt` at receipt time                                                                                                                              |
| Lockout countdown         | seconds remaining                                                  | `ApiError.retryAfterSeconds` minus elapsed since `ApiError.receivedAt`                                                                                                                      |
| Rate limit disable window | re-enable timestamp                                                | fixed five second constant decided in this spec                                                                                                                                             |
| MFA expiry notice         | inline message on `/login`                                         | router `location.state.notice === 'mfa_expired'`, read once by the login component on mount (single use, lost on further navigation, acceptable because the user must sign in again anyway) |
| Wrong code signal         | inline error, cleared input                                        | `ApiError.status === 401` from `/auth/mfa/verify`                                                                                                                                           |
| Lockout signal            | countdown UI                                                       | `ApiError.status === 429` with `reason === 'locked'`                                                                                                                                        |
| Rate limit signal         | backoff message                                                    | `ApiError.status === 429` without `locked` reason                                                                                                                                           |
| Network failure signal    | inline error                                                       | `ApiError.status === 0` → string key `auth.networkError`                                                                                                                                    |
| Inline error copy         | all auth error messages                                            | `src/strings.ts` keys `auth.invalidCredentials`, `auth.invalidCode`, `auth.locked`, `auth.rateLimited`, `auth.networkError`                                                                 |
| Countdown clamp           | zero floor on all countdown math                                   | missing or non positive `retryAfterSeconds`/`expires_in` treated as 0                                                                                                                       |
| `acceptProfile` call      | session bootstrap on success                                       | `queryClient` from the `useQueryClient()` hook in the login/MFA components                                                                                                                  |
| Session teardown          | anonymous state, cleared grant, empty cache, cleared pending token | `clearSessionState` calling `markAnonymous`, `bumpSessionEpoch`, `queryClient.clear()`, `clearPendingAuth`                                                                                  |
| Enroll gate route         | `/mfa/enroll`                                                      | `UserProfile.mfa_enrolled === false`                                                                                                                                                        |

**Key invariants**:

- Passwords and pending tokens are never persisted to web storage, logs, or URLs; the pending token exists only in module memory.
- No 429 ever triggers an automatic retry; lockout countdowns are derived, never stored, so they cannot disagree with the server deadline.
- Session teardown stays atomic: `clearSessionState` marks anonymous, bumps the epoch (killing the step up grant), and clears the whole query cache in one call, fixing the two majors from the spec 0003 review.
- MFA verify sends the pending token exactly once per attempt; a new login submit always clears any stale pending token first.
- The pending token is cleared by every session teardown path, including a global 401 dispatch from the error action map.
- No form library may be added; both screens use plain React state.
- Deny by default holds: auth screens render only for anonymous or enrolling sessions per the existing guards.

**Security model**:

Cookie based session per spec 0003 (`credentials: 'include'`, HttpOnly cookie, nothing readable by JS). The pending token is a bearer style short lived credential held in memory only and sent only to `/auth/mfa/verify`; it grants nothing beyond completing that login. Login and MFA endpoints are anonymous by design and rely on backend rate limiting plus lockout; the client adds no credential storage and no retry that could amplify attempts. No compliance scope beyond the classified system's existing posture: this feature must not weaken it (no secrets in storage, no attempt counter UI that aids enumeration, uniform "invalid credentials" message).

**Configuration required**: none new. `VITE_API_BASE_URL` from spec 0003 covers the backend origin.

**Critical test scenarios** (each maps to an acceptance criterion in ## Requirements):

- Happy path: login returns `mfa_required`, MFA verify returns a profile, user lands on `/vault` with shell rendered, verifies **AC-1**, **AC-2**, **AC-6**, **AC-7**
- Happy path variant: login returns a profile directly (no MFA), user lands on role route, verifies **AC-1**, **AC-2**
- Edge case: browser refresh during the MFA challenge loses the pending token (memory only) and returns the user to a fresh login, verifies **AC-9**
- Failure case: 429 `locked` on login shows countdown, form disabled, re-enables after deadline; 429 rate limit disables for five seconds; network failure shows inline error, verifies **AC-3**, **AC-4**, **AC-5**
- Auth/permission: wrong MFA code shows inline error and clears input; pending expiry redirects to `/login` with notice; "use a different account" discards token; logout clears session and lands on `/login` even when the API call fails, verifies **AC-6**, **AC-7**, **AC-8**, **AC-9**

## Build plan

Ordered as a Tracer Bullet: the thinnest real sign in thread first (pending token holder plus direct login to landing), then the MFA challenge thickened in, then logout teardown hardened, then polish.

1. Create `src/infrastructure/pending-auth.ts` (holder per the data model sketch, plus `RATE_LIMIT_BACKOFF_SECONDS`) and fix `clearSessionState` in `src/presentation/session.ts` in place to bump the session epoch, clear the whole query cache, and clear the pending token; update `useSignOut` to own the `/login` navigation; add unit tests, satisfies **AC-8**, **AC-9**
2. Build the login screen in `src/routes/auth.tsx` (or a feature folder under `src/presentation/`): fields, submit gating, error mapping for 401/429 locked/429 rate limit/network, lockout and rate limit countdown UI, success routing for all three `LoginResult` shapes, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-5**
3. Build the MFA challenge screen: six digit auto submitting input, pending lifetime countdown, wrong code and lockout handling, "use a different account", expiry redirect with router state notice, satisfies **AC-6**, **AC-7**
4. Wire logout end to end through the existing shell button (already calls `useSignOut`; verify the hardened teardown path and `/login` landing), satisfies **AC-8**
5. Add all copy to `src/strings.ts`, apply labels and `aria-live` regions per the design system, satisfies **AC-11**
6. Component and unit tests with Vitest, MSW, and Testing Library covering every critical scenario plus edge cases (double submit, refresh losing pending token, countdown resume), satisfies **AC-1** through **AC-11**

## Consequences

**Positive**:

- The app gets its first real user facing flow; every later authenticated feature stands on a proven session path.
- Lockout and rate limit UX is driven by typed error fields, so countdowns cannot drift from server truth.
- The pending token pattern (memory only holder) is reusable for any future short lived credential.
- Fixes the two review majors from spec 0003 before they can ship a latent grant leak.

**Negative / tradeoffs**:

- A browser refresh during MFA challenge loses the pending token and forces a fresh login; accepted for security simplicity.
- Two countdown UIs (lockout and pending expiry) add a small shared countdown hook worth keeping generic.
- The five second rate limit disable is a client convention, not server truth; if the API later sends a real retry hint this constant should be revisited.

**Neutral**:

- `/mfa/enroll` remains a placeholder until feature 5; the enroll route already exists and guards already route to it.
- Adds the first mutation style flows (login, verify, logout) that exercise `acceptProfile`, `clearSessionState`, and the pending holder together.
- New strings keys follow the existing flat dot convention in `src/strings.ts`.

## Follow-up

- [ ] Feature 5 (MFA enrollment gate) builds the real `/mfa/enroll` screen; this spec only guarantees correct routing to it.
- [ ] Feature 6 (app shell and session handling) owns the `/me` on focus refresh, unpredicted 403 handling, and the alerts bell; logout UX beyond the immediate action (confirm dialog, post logout notice) can be reconsidered there.
- [ ] If the backend ever returns a structured retry hint for non lockout 429s, replace the fixed five second disable with the server value.
- [ ] Consider a "return to attempted URL" redirect after login if user feedback asks for it; deliberately out of scope now.

## Rationale

Reasoning, options considered, and references: see [rationale.md](rationale.md).
