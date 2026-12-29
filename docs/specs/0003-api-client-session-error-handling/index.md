# 0003. API client, session and error handling

**Date**: 2026-12-29
**Status**: In Progress

## Summary

One typed HTTP layer that every screen uses to talk to the `/v1` API, plus the session state and error routing that decide what the UI does when calls fail. It uses a thin `fetch` wrapper under TanStack Query for caching, React Router for navigation, and a single typed `ApiError` that a central action map turns into redirects, lockout screens, and toasts. This is the plumbing every later slice stands on, so it is built once, correctly, before any screen work.

## Requirements

**User stories**:

- As a screen developer, I want one typed client so every API call shares auth, error, and content handling.
- As the app, I want session bootstrap and global error routing so auth failures and policy denials land in the right UI state without each screen reimplementing it.
- As a screen, I want `can()` and `clearanceAtLeast()` helpers so navigation and actions hide what the role cannot do.

**Acceptance criteria** (the contract, each criterion is IDed and independently checkable):

- **AC-1**: Every request sends `credentials: 'include'`; JSON is the default body type; `FormData` and `blob` responses are supported; the base URL comes from `VITE_API_BASE_URL` defaulting to `/v1`, and a malformed value fails fast at startup.
- **AC-2**: Every failure surfaces as a typed `ApiError` carrying `status`, `detail` (string or object, unwrapped from FastAPI's `detail` envelope), and parsed `reason` / `retry_after_seconds` where present; network failure produces `status: 0`.
- **AC-3**: A central status plus reason action map handles global effects: 401 clears the session and navigates to `/login` (except on the auth screen paths `/login`, `/mfa`, `/mfa/enroll`, where the caller renders inline); any 403 whose detail carries `reason: "mfa_enrollment_required"` (object detail) or a detail string mentioning MFA enrollment navigates to `/mfa/enroll`; 429 `locked` exposes `retryAfterSeconds` plus the time the error was received so a countdown UI can run (the countdown and re-enable behavior belong to the screens); 429 rate limit produces a backoff message with no auto retry; 413 and 415 surface for inline upload form errors; 422 is mappable to form fields via a helper that strips the leading `body`/`query`/`path` segment from each Pydantic `loc` entry and joins the remainder as the field name; a 500 whose `detail` string exactly equals `integrity check failed` (case sensitive) raises a severe toast and is never retried; 403 `insufficient_clearance` and 404 pass through to the caller untouched for inline locked or not found rendering.
- **AC-4**: On app load the client fetches `/v1/auth/me`; a valid profile populates session state, `mfa_enrolled: false` routes to `/mfa/enroll`, a 401 routes to `/login`, and the post login landing route is derived from `role` (user to `/vault`, admin to `/users`, auditor to `/audit`, any unrecognized role to `/profile`). A network failure during bootstrap leaves the session `unknown` with an error state and a manual retry path; it never hangs or white screens.
- **AC-5**: A step up grant holder keeps the TOTP grant token in memory only, keyed to the session, cleared on logout, on 401, and on expiry.
- **AC-6**: `can(role, capability)` and `clearanceAtLeast(n)` helpers exist and their capability mapping matches product spec sections 2 and 4.2 (nav matrix and role abilities).
- **AC-7**: Typed functions exist for the full `/v1/auth` surface: login, MFA verify, logout, me, MFA enroll start, MFA enroll confirm, and step up confirm.
- **AC-8**: The shared `QueryClient` defaults to `staleTime` 30 seconds, `refetchOnWindowFocus` true, and a retry policy of exactly one retry when `ApiError.status === 0` (network failure) and zero retries for any HTTP error status; mutation helpers invalidate query keys by prefix, and query keys follow the convention `['<domain>', ...params]` (for example `['auth', 'me']`, `['vault', filters]`).
- **AC-9**: React Router is installed and a minimal route table exists covering the auth routes (`/login`, `/mfa`, `/mfa/enroll`) plus a guarded placeholder for authenticated routes, so the navigation targets the error map needs already resolve.
- **AC-10**: No screen white screens on an API error; API errors surface through per query error state, and a single root error boundary catches render crashes as a last resort on every route.

## Decision

**Chosen option**: Option 2: TanStack Query plus thin fetch client plus React Router

One typed `fetch` wrapper owns transport (credentials, body modes, error unwrapping), TanStack Query owns server state and cache policy, React Router owns navigation for the global error actions, and a session module owns profile bootstrap plus the in memory step up grant. Clean Architecture layering is honored: the client and endpoint modules live in `src/infrastructure/api/`, pure gating helpers in `src/domain/`, and session wiring consumed by `src/presentation/` providers.

**Implementation skills**: `tanstack-query` (`thongdn-it/react-agent-skills`, `.agents/skills/tanstack-query/`) · `react-router` (`remix-run/react-router`, `.agents/skills/react-router/`) · `vitest` (`thongdn-it/react-agent-skills`, `.agents/skills/vitest/`) · `msw` (`thongdn-it/react-agent-skills`, `.agents/skills/msw/`)

## Feature design

**Data model sketch** (client side only, no persistence):

- `ApiError`: `{ status: number; detail: string | Record<string, unknown>; reason?: string; retryAfterSeconds?: number; challengeToken?: string; grantToken?: string; expiresIn?: number; receivedAt: number; cause?: unknown }`. `status: 0` means network failure. `reason`, `retryAfterSeconds`, `challengeToken`, `grantToken`, and `expiresIn` are parsed from object shaped `detail` payloads (`{"reason": "locked", "retry_after_seconds": N}`, `{"reason": "step_up_required", "challenge_token": "...", "expires_in": N}`, `{"reason": "mfa_enrollment_required"}`, step up confirm `{"grant_token": "...", "expires_in": N}`). `receivedAt` is `Date.now()` at throw time so countdown UIs have an anchor.
- `UserProfile` (mirrors API): `{ id, username, email, display_name, role: 'admin' | 'user' | 'auditor', clearance: 1..5, is_active, mfa_enrolled, created_at }`.
- `LoginResult`: union of `UserProfile` (no MFA) and `{ mfa_required: true, pending_token: string, expires_in: number }`.
- `StepUpGrant`: `{ token: string; expiresAt: number }` held in the session module as a single slot, memory only, tagged with a session epoch (an integer incremented on every login and logout) so a grant minted under an old session can never be read under a new one.
- `SessionState`: discriminated union `unknown | anonymous | enrolling | active | bootstrapError`, derived from the `me` query result; `active` carries the `UserProfile`, `bootstrapError` carries the `ApiError` for a failed `/me` fetch with a manual retry.
- `Capability`: fixed string union enumerated in code: `vault.browse`, `vault.search`, `vault.shared`, `folders.manage`, `documents.upload`, `documents.versions`, `documents.restore`, `documents.delete`, `shares.manage`, `users.manage`, `audit.read`, `audit.export`, `audit.verify`, `alerts.read`, `alerts.acknowledge`, `profile.read`. The role to capability matrix is fixed in code against product spec sections 2 and 4.2: `user` gets the vault, folders, documents, shares, and profile capabilities; `admin` gets `users.manage`, `alerts.read`, `alerts.acknowledge`, `profile.read`; `auditor` gets `audit.read`, `audit.export`, `audit.verify`, `alerts.read`, `alerts.acknowledge`, `profile.read`.

**State transitions**:

- Session: `unknown` (bootstrap in flight) → `active` (`me` 200, `mfa_enrolled: true`) · `enrolling` (`me` 200, `mfa_enrolled: false`) · `anonymous` (`me` 401 or explicit logout) · `bootstrapError` (`me` network failure or 5xx; manual retry via query refetch). Any 401 on an authenticated call forces `anonymous` and navigates to `/login`.
- Step up grant: absent → held (on `step-up/confirm` success) → absent (logout, any 401, epoch change, or `expiresAt` passed; expiry checked on every read and cleared lazily). A single slot means a newer confirm replaces an older grant; concurrent prompt coordination is owned by the download feature (see Follow-up).

**API surface** (all under `{base}/v1`, credentials included):

| Endpoint                          | Method | Key inputs                                     | Key outputs                       | Auth                        | Key errors                                       |
| --------------------------------- | ------ | ---------------------------------------------- | --------------------------------- | --------------------------- | ------------------------------------------------ |
| `/auth/login`                     | POST   | `username`, `password`                         | `UserProfile` or MFA pending      | anon                        | 401, 429 locked                                  |
| `/auth/mfa/verify`                | POST   | `pending_token`, `code`                        | `UserProfile`                     | anon (pending)              | 401, 429 locked                                  |
| `/auth/logout`                    | POST   | none                                           | 204                               | session                     | 401                                              |
| `/auth/me`                        | GET    | none                                           | `UserProfile`                     | session                     | 401                                              |
| `/auth/mfa/enroll/start`          | POST   | none                                           | `secret`, `otpauth_uri`, `qr_svg` | session (unenrolled)        | 401, 403                                         |
| `/auth/mfa/enroll/confirm`        | POST   | `code`                                         | `UserProfile`                     | session (unenrolled)        | 401, 422                                         |
| `/auth/step-up/confirm`           | POST   | `challenge_token`, `code`                      | `grant_token`, `expires_in`       | session                     | 401, 429 locked                                  |
| `/{resource}/.../content` pattern | GET    | path params, optional `X-Step-Up-Grant` header | blob bytes                        | session (+grant at SECRET+) | 403 step_up_required, 403 insufficient_clearance |

The generic client also exposes `request<T>(path, init)` returning parsed JSON, `requestBlob(path, init)` for byte routes, and `requestForm(path, formData)` for multipart uploads.

**Value sourcing**:

| Action                   | Value produced / displayed             | Source                                                                                                     |
| ------------------------ | -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Session bootstrap        | profile, role, clearance, mfa_enrolled | `GET /v1/auth/me` response                                                                                 |
| Post auth landing route  | target path                            | `UserProfile.role` mapped per spec 4.2 (user `/vault`, admin `/users`, auditor `/audit`)                   |
| Lockout countdown        | seconds remaining                      | `ApiError.retryAfterSeconds` parsed from 429 `locked` detail                                               |
| Step up grant            | grant token, expiry                    | `POST /v1/auth/step-up/confirm` response (`grant_token`, `expires_in`)                                     |
| MFA enroll gate          | enroll required flag                   | `UserProfile.mfa_enrolled === false` from `/me`                                                            |
| Nav/action visibility    | allowed or denied                      | `can(role, capability)` / `clearanceAtLeast(n)` against the enumerated capability matrix above             |
| Lockout countdown anchor | remaining seconds                      | `ApiError.retryAfterSeconds` minus elapsed time since `ApiError.receivedAt`                                |
| Grant validity           | usable or cleared                      | grant `expiresAt` versus `Date.now()` on read, plus session epoch match                                    |
| Toast severity and copy  | message and variant                    | action map decision per status; integrity failure uses the severe variant, session expiry a standard toast |
| Upload rejection message | error text                             | `ApiError.status` 413/415 plus `detail` string                                                             |
| Field errors on 422      | per field messages                     | `ApiError.detail` object `loc` array mapped by helper to form field names                                  |

**Key invariants**:

- Session credentials live only in the HttpOnly cookie; nothing auth related is written to `localStorage`, `sessionStorage`, or JS readable cookies.
- The step up grant exists only in module memory; it is never persisted and is cleared on logout, any 401, and expiry.
- 429 responses never trigger automatic retry; 500 `integrity check failed` is never retried.
- A 404 is rendered as "not found" indistinguishably; the UI never reveals whether a hidden document exists.
- Deny by default: gating helpers return `false` for unknown roles or capabilities.
- Global error actions are idempotent: clearing an already cleared session or navigating to the current route is a no op, so StrictMode double effects and concurrent 401s cannot corrupt state.
- Session teardown is atomic: one `clearSession()` clears the query profile, the step up grant, and bumps the session epoch together; there is no window where the grant outlives the session.

**Security model**:

Cookie based session (`SameSite=Lax`, `Secure` in prod, `credentials: 'include'`). Bearer token mode is not implemented; if a split origin deployment appears it is a follow up, not a silent fallback. The client must not log request or response bodies containing credentials or document content. This feature touches the auth boundary for a classified system; audit obligations live backend side, the UI's duty is to never weaken them (no credential storage, no retry storms that trip lockout).

**Configuration required**:

- `VITE_API_BASE_URL`: optional; API base including the `/v1` prefix or an origin to prefix. Defaults to `/v1`. Validation rule: the value must be either a path starting with `/` (no query, no credentials) or an absolute `http://`/`https://` URL; anything else throws before render.

**Critical test scenarios** (each maps to an acceptance criterion in ## Requirements):

- Happy path: mock `/auth/login` returning a profile, `/auth/me` bootstrap, and a sample GET all succeed through the client and query layer, verifies **AC-1**, **AC-4**, **AC-7**
- Failure case: a 429 `locked` response surfaces `retryAfterSeconds` and performs zero automatic retries; a network failure retries exactly once then surfaces `status: 0`; a `/me` network failure on bootstrap lands in `bootstrapError` with a working retry, verifies **AC-2**, **AC-3**, **AC-4**, **AC-8**
- Auth/permission: an authenticated call returning 401 clears the session state and navigates to `/login`; `mfa_enrolled: false` on `/me` routes to `/mfa/enroll`; `can('auditor', 'vault.browse')` is false, verifies **AC-3**, **AC-4**, **AC-5**, **AC-6**

## Build plan

Ordered as a Tracer Bullet: a thin end to end thread (config, transport, one typed call) first, then thickened layer by layer.

1. Install `react-router` and `@tanstack/react-query`; add env config module with startup validation for `VITE_API_BASE_URL`, satisfies **AC-1**, **AC-9**
2. Build the fetch wrapper and `ApiError` type: credentials, JSON/FormData/blob modes, FastAPI detail unwrapping, reason and retry_after parsing, network failure mapping, satisfies **AC-1**, **AC-2**
3. Build the error action map and global handlers: session clearing, router navigation for 401 and enrollment, lockout state exposure, integrity toast hook, 422 field error helper, satisfies **AC-3**
4. Build the auth endpoint module (all seven functions) and session module (me bootstrap via query, grant holder, clear rules), satisfies **AC-4**, **AC-5**, **AC-7**
5. Build gating helpers `can()` and `clearanceAtLeast()` with the enumerated capability matrix and the role mapping fixed in the spec, satisfies **AC-6**
6. Wire providers: `QueryClient` with the decided defaults (staleTime, focus refetch, retry predicate) and the `['<domain>', ...params]` key convention, router with auth placeholder routes and a guarded authenticated shell placeholder, root error boundary, satisfies **AC-8**, **AC-9**, **AC-10**
7. Unit and integration tests with Vitest and MSW covering the critical scenarios, satisfies **AC-1** through **AC-10**

## Consequences

**Positive**:

- Every later feature gets auth, errors, caching, and gating for free; screens only write queries and mutations.
- The error contract is enforced in one place, so the product spec's interceptor table cannot drift per screen.
- Cookie sessions keep tokens out of JS reach entirely.

**Negative / tradeoffs**:

- Copied and hand maintained endpoint typings can drift from the backend; mitigated by typing only the auth surface now and each feature's DTOs with that feature.
- TanStack Query and React Router are new dependencies the team must learn; both are boring, widely used choices.
- The global action map couples error handling to router and toast singletons; tests must mock navigation.

**Neutral**:

- Adds the first real application routes, replacing the gallery pathname check for non dev paths (gallery stays dev only).
- `VITE_API_BASE_URL` becomes the single place to point the app at a non same origin API.

## Follow-up

- [ ] Confirm the officer `GET /v1/alerts` behavior during `/check verify` of the alerts feature (spec 4.2 footnote); the capability map assumes alerts are admin and auditor only until proven otherwise.
- [ ] Alerts feed polling (product spec 5.16, 60 second interval with visibility pause) is implemented by the alerts feature on top of this client's query layer.
- [ ] Concurrent step up prompt sharing and mid download grant expiry recovery (product spec 5.12) are owned by the download and step up feature; this spec provides only the single slot grant holder.
- [ ] Bearer token mode for split origin deployments, if ever needed.
- [ ] CORS and cookie domain settings on the API when a non same origin frontend is deployed.

## Rationale

Reasoning, options considered, and references: see [rationale.md](rationale.md).
