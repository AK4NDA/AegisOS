# 0005. MFA enrollment gate

**Date**: 2026-12-30
**Status**: Accepted

## Summary

This spec defines the hard gate that forces every authenticated user to enroll a TOTP authenticator before they can use any protected screen. The backend already issues a pending secret, accepts a confirmation code, and blocks unenrolled sessions on every protected route; this spec pins down the client side contract: the enroll screen, its escape hatch, its error states, and the rule that the secret never touches web storage. Most of the screen already exists from spec 0004; this spec closes the gaps the review found (unsanitized server SVG, no sign out, unenforced throttles) and makes the behavior the contract.

## Context

The classified system requires MFA for every account. The backend (project beta, spec 0004 there) already enforces this: `POST /v1/auth/mfa/enroll/start` and `/confirm` exist, already enrolled users get 403, confirm shares the account lockout with login, and a dependency blocks every other protected route for sessions whose `mfa_enrolled` is false. The client mirrors this with session status `enrolling` and route guards, but the contract was never written down: the scope row for feature 5 says "needs a decision" and the review of spec 0004 flagged that the enroll screen had no escape hatch, rendered the server QR unsanitized, and did not enforce the same lockout throttles as the other auth forms.

Without a spec, `/develop` would inherit whatever the current code happens to do, including the XSS prone `dangerouslySetInnerHTML` for the QR code and a trap screen with no way out. The decision that matters most here is how the QR is rendered, because the backend returns raw SVG markup and the classified system's posture is non negotiable on injection.

## Requirements

**User stories**:

- As an officer, I want to be forced through MFA enrollment before using the vault so that my account meets the security bar.
- As an officer, I want a clear QR code and manual setup key so that I can add the authenticator correctly on the first try.
- As an officer, I want a way to sign out from the enroll screen so that a wrong account or a lost authenticator does not trap me.

**Acceptance criteria** (the contract, each criterion is IDed and independently checkable):

- **AC-1**: An authenticated session with `mfa_enrolled: false` (session status `enrolling`) is redirected to `/mfa/enroll` from every guarded surface: `RequireAuth` children, `GuestOnly` routes, and any direct navigation to a protected path.
- **AC-2**: `/mfa/enroll` renders only for `enrolling` sessions; `active` sessions redirect to `landingPathFor(profile.role)`, `anonymous` sessions redirect to `/login`, and unknown/bootstrap states show the session screen.
- **AC-3**: On mount (and on each retry after a start failure) the screen calls `POST /v1/auth/mfa/enroll/start`, then renders the QR code generated client side from the returned `otpauth_uri` plus the manual secret formatted in groups of four with a copy control.
- **AC-4**: Submitting six digits calls `POST /v1/auth/mfa/enroll/confirm` with `{ code }`; on success the returned profile (with `mfa_enrolled: true`) is accepted into the query cache and the user lands on `landingPathFor(profile.role)`.
- **AC-5**: Confirm failures map like the other auth forms: 401 shows an inline "invalid code" style error and clears the input; 429 `locked` shows the lockout message with a live countdown and disables the form until the deadline; plain 429 disables for the fixed backoff window; a 403 (already enrolled, a state the guards make unreachable) and any other failure show a generic inline error.
- **AC-6**: The TOTP secret and `otpauth_uri` are never written to localStorage, sessionStorage, cookies, or any persistent client store; they live only in component state for the life of the screen.
- **AC-7**: The enroll screen offers a sign out control that runs the same teardown as everywhere else (logout call, session clear, pending auth clear, navigate to `/login`).
- **AC-8**: An enroll start failure shows an inline error with a retry action; retry calls start again and a fresh secret replaces the old one. All start errors, including 429, use this generic retry state.
- **AC-9**: The confirm form cannot double submit: submit is disabled until exactly six digits are entered, while a request is in flight, and while any throttle countdown is active.
- **AC-10**: No server supplied markup is injected into the DOM for the QR code; `enroll.qr_svg` from the start response is unused by the client.
- **AC-11**: The screen meets the accessibility baseline: labelled inputs, `role="alert"` for errors, keyboard operable controls, and color is never the only signal.

## Options considered

### Option 1: Generate the QR client side from `otpauth_uri`

Render the QR in the browser with a small React QR component fed by the `otpauth_uri` the start endpoint already returns. The server `qr_svg` field is ignored entirely.

**Pros**:

- Removes `dangerouslySetInnerHTML` completely; no server markup ever enters the DOM, closing the review's XSS finding at the root
- One small, boring, widely used dependency
- The manual key path already proves the URI contents are correct

**Cons**:

- Adds a dependency and a few KB of bundle
- Duplicates QR generation the backend already does (harmless, the backend field stays for API completeness)

### Option 2: Sanitize the server `qr_svg` before injection

Keep rendering the backend SVG but pass it through DOMPurify with an SVG profile first.

**Pros**:

- No new QR dependency; reuses the backend's QR
- Sanitization is a well understood pattern

**Cons**:

- Still injects server controlled markup into an auth adjacent page; a sanitizer misconfiguration or bypass becomes stored XSS in a classified system
- Two sources of truth for what the QR encodes (server SVG vs URI) that can drift

### Option 3: Keep the unsanitized injection

Status quo: render `enroll.qr_svg` raw.

**Pros**:

- Zero work, zero dependencies

**Cons**:

- SVG event handler attributes in a compromised or buggy API response execute in the page; unacceptable posture for this system, and already flagged by review

## Decision

**Chosen option**: Option 1: Generate the QR client side from `otpauth_uri`

The enroll screen renders its QR with `qrcode.react` (`QRCodeSVG`, `value={otpauth_uri}`, `size={144}`, default error correction level `M`) inside the existing bordered container, and ignores `qr_svg` entirely. The escape hatch sits in the `EnrollPage` header opposite the "required" badge, styled as a secondary button with a `LogOut` icon and the shared `strings['shell.logout']` label, wired to `useSignOut`. Throttle enforcement and secret handling follow the acceptance criteria above.

**Implementation skills**: `vitest` (`thongdn-it/react-agent-skills`, `.agents/skills/vitest/`) · `msw` (`thongdn-it/react-agent-skills`, `.agents/skills/msw/`) · `react-router` (`remix-run/react-router`, `.agents/skills/react-router/`)

## Feature design

**Data model sketch**:

- Client `EnrollSession` (component state only, not persisted): `secret: string`, `otpauth_uri: string`, plus UI state `code`, `submitting`, `failure` with optional `lockDeadline`/`backoffDeadline`. No entity, no table, no web storage.
- Server side (already built, referenced not redesigned): pending TOTP secret stored AES-GCM sealed on the user row with `totp_enabled_at = null`; each `enroll/start` generates a fresh secret and invalidates the previous pending one; `enroll/confirm` sets `totp_enabled_at` and `totp_last_counter` on success.
- `UserProfile.mfa_enrolled: boolean` flips to `true` via the confirm response and drives session status `enrolling` → `active`.

**State transitions**:

- Session status: `enrolling` → `active` on confirm success; `enrolling` → `anonymous` on sign out or session 401.
- Enroll screen: `loading` → `ready` (start succeeded) → `confirming` → `active`; `loading`/`ready` → `loadFailed` (start error) → retry → `loading`.

**API surface**:

| Endpoint                    | Method | Key inputs                  | Key outputs                          | Auth                           | Key errors                                                                  |
| --------------------------- | ------ | --------------------------- | ------------------------------------ | ------------------------------ | --------------------------------------------------------------------------- |
| /v1/auth/mfa/enroll/start   | POST   | none (session cookie)       | secret, otpauth_uri, qr_svg (unused) | authenticated, unenrolled only | 401, 403 already enrolled, 429 rate limit                                   |
| /v1/auth/mfa/enroll/confirm | POST   | code:string (req, 6 digits) | UserProfile (mfa_enrolled=true)      | authenticated, unenrolled only | 401 invalid code, 403 already enrolled, 429 locked with retry_after_seconds |
| every other protected route | any    | —                           | —                                    | denied for enrolling sessions  | 403 mfa enrollment required (backend gate, spec 0003 backend)               |

**Value sourcing**:

| Action                | Value produced / displayed | Source                                                                                                                                                                                                    |
| --------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| render QR             | QR image                   | `otpauth_uri` from enroll/start response, encoded client side                                                                                                                                             |
| render manual key     | grouped secret text        | `secret` from enroll/start response, grouped client side (4 char groups)                                                                                                                                  |
| countdown timers      | seconds remaining          | `ApiError.receivedAt` plus `retry_after_seconds` or `RATE_LIMIT_BACKOFF_SECONDS` from `src/infrastructure/pending-auth.ts`, displayed through `formatCountdown` from `src/presentation/auth/countdown.ts` |
| start failure message | inline error with retry    | `strings['auth.enrollStartFailed']`                                                                                                                                                                       |
| post confirm landing  | destination path           | `profile.role` from confirm response through `landingPathFor` (domain gating, spec 0003)                                                                                                                  |
| gate decision         | redirect to /mfa/enroll    | `session.profile.mfa_enrolled` from `/v1/auth/me` (spec 0003)                                                                                                                                             |

**Key invariants**:

- An `enrolling` session can reach only `/mfa/enroll` (plus sign out); every other client route funnels back through the guards.
- The pending TOTP secret exists only in component state on the client and sealed on the server; it is never persisted client side.
- Each `enroll/start` call replaces the pending secret; the UI always shows the latest start response.
- Confirm is impossible while submitting or while a lockout/backoff deadline is active.
- Backend remains the enforcement point: even if client guards fail, the API denies protected routes for unenrolled sessions.

**Security model**:

- Both endpoints require an authenticated session and reject already enrolled users with 403; they are rate limited like the other auth endpoints.
- Confirm shares the account lockout (5 failures, 15 minute lockout) with login and step up; the client mirrors the countdown but the server is authoritative.
- The pending secret is AES-GCM sealed at rest on the server and never leaves the enroll screen's memory on the client; audit entries `mfa.enroll` start/confirm are written server side in the same transaction.
- Compliance scope: classified system auth; no new PII, but the secret handling rules above are the security contract.

**Configuration required**:

- None. No new environment variables or credentials; `qrcode.react` is a bundled dependency.

**Critical test scenarios** (each maps to an acceptance criterion in ## Requirements):

- Happy path: unenrolled login → `/mfa/enroll` → start returns secret/URI → QR renders client side → six digit confirm → lands on role home with `mfa_enrolled: true`, verifies **AC-1**, **AC-3**, **AC-4**
- Failure case: confirm returns 429 locked → countdown shows, form disabled until deadline, typing cannot cancel the throttle, verifies **AC-5**, **AC-9**
- Auth/permission: enrolled session visiting `/mfa/enroll` redirects to role landing; anonymous session redirects to `/login`; start failure shows retry that fetches a fresh secret, verifies **AC-2**, **AC-8**
- Secret hygiene: assert localStorage/sessionStorage contain no secret or otpauth_uri after render and after confirm, verifies **AC-6**

## Build plan

1. Add `qrcode.react` and replace the `dangerouslySetInnerHTML` QR block in `EnrollForm` with `QRCodeSVG` (`value`, `size={144}`) fed by `otpauth_uri`; stop reading `qr_svg`. The `previewData` prop stays for tests and previews, but when provided its `otpauth_uri` also goes through the client side QR, never `qr_svg`. Satisfies **AC-3**, **AC-10** — done
2. Add a sign out control to the `EnrollPage` header opposite the required badge, wired to `useSignOut`, satisfies **AC-7** — done
3. Verify and tighten enroll start/confirm error mapping against AC-5 and AC-8 (generic retry for start errors, full throttle set for confirm), satisfies **AC-5**, **AC-8**, **AC-9** — done
4. Extend tests: guard routing for all three session statuses, secret not persisted, throttle persistence on confirm 429, sign out teardown, start retry freshness, satisfies **AC-1**, **AC-2**, **AC-5**, **AC-6**, **AC-7**, **AC-8**, **AC-9** — done
5. Live verify pass against the backend with a fresh unenrolled account, satisfies all ACs

## Consequences

**Positive**:

- The QR XSS finding from the spec 0004 review is closed by construction, not by sanitizer configuration.
- The enroll screen gains the same throttle guarantees as login and MFA, ending the inconsistent error handling the review flagged.
- Users trapped on the enroll screen get a real exit, matching the MFA challenge screen.

**Negative / tradeoffs**:

- One more dependency (`qrcode.react`) for a screen users see once.
- The backend `qr_svg` field becomes dead weight on the client; it stays in the API for compatibility.
- Voluntary re enrollment stays out of scope, so rotating an authenticator still requires an admin reset plus this same gate.

**Neutral**:

- No schema changes, no new endpoints, no new env vars; the backend contract is consumed as is.
- Spec 0004's enroll routing note is superseded by this spec owning the enroll screen behavior.

## Follow-up

- [ ] Spec or scope item for voluntary MFA re enrollment (authenticator rotation) once My Account exists; backend currently 403s already enrolled users on both enroll endpoints.
- [ ] Backend could drop `qr_svg` from `MfaEnrollStartResponse` once no client consumes it; coordinate with project beta before removing.

## References

**Project sources** (verifiable, in this repo):

- `docs/specs/0004-sign-in-mfa-logout/index.md` · pending token, countdown, and error mapping patterns this spec reuses
- `docs/specs/0003-api-client-session-error-handling/index.md` · session bootstrap, `enrolling` status, and `{status, detail}` error contract
- `docs/scope/auth.md` · feature 5 scope row and done when criteria
- Backend `docs/specs/0004-mfa-login-protection/index.md` (project beta) · enroll endpoints, shared lockout, and the server side enrollment gate
- `docs/reviews/2026-12-30-feat-sign-in-mfa-challenge-logout.md` · the review findings this spec resolves

**Practices & standards**:

- TOTP enrollment per RFC 6238 with the secret shown once and confirmed before activation
- Defense in depth: client guards mirror the backend gate, which remains the enforcement point
- Deny by default rendered silently, per project security posture
