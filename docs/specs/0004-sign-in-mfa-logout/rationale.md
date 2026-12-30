# 0004 rationale: sign in, MFA challenge and logout

## Context

The foundation layer (specs 0001 to 0003) shipped routing, guards, the typed auth API client, the session module, and error action map, but every auth route is a placeholder. This feature is the first real user facing flow: officers, admins, and auditors must sign in, complete the MFA challenge when required, and sign out cleanly. The product spec (`docs/reference/frontend-product-spec.md` sections 5.1, 5.2, 5.4) and the integration guide (`docs/reference/frontend-integration-guide.md`) already define the wire behavior; this spec settles the client side decisions those documents leave open.

Forces at play: the pending MFA token is a short lived bearer credential that must never reach persistent storage; lockout and rate limit timing come from `ApiError.retryAfterSeconds` and `receivedAt`, so any countdown must derive from those fields rather than a stored deadline that can drift; a refresh mid challenge should fail safe (lose the token, restart login) rather than persist a credential; the spec 0003 review left two majors in session teardown (epoch bump and full cache clear) that this feature's logout path is the right place to fix because it exercises teardown for real.

The consequence of not deciding: the build would invent a pending token store (probably `sessionStorage`, a leak vector), invent countdown mechanics (probably stored deadlines that disagree with the server), and ship logout that leaves the step up grant and domain caches alive. None of that is acceptable for a classified system.

## Options considered

### Option 1: pending token in sessionStorage plus react-hook-form

Hold the MFA pending token in `sessionStorage` and build both forms with react hook form for validation and submit state.

**Pros**:

- Token survives refresh, so a mid challenge reload does not force re login.
- A mature form library handles submit state, errors, and accessibility wiring.

**Cons**:

- `sessionStorage` is readable by any JS on the origin, which widens the credential exposure surface for a bearer token; the product spec's security posture favors memory only.
- Adds a dependency for two small forms whose only real complexity is submit gating and inline errors.
- Refresh survival is a convenience, not a requirement; losing the token on refresh is the safer failure.

### Option 2: dedicated pending token holder in memory plus plain React forms (chosen)

A small module `src/infrastructure/pending-auth.ts` holds `{ token, expiresAt }` in module memory with subscribe/notify and lazy expiry, mirroring the step up grant pattern. Forms use plain React state with the existing design system primitives.

**Pros**:

- Credential never touches web storage; a refresh fails safe by restarting login.
- Reuses the established grant holder pattern, so the mental model stays consistent.
- No new dependencies; the forms' complexity is submit gating, inline errors, and countdowns, all straightforward in plain state.
- Countdown values derive from `ApiError` fields, so they cannot disagree with the server deadline.

**Cons**:

- A refresh mid challenge forces a fresh login (accepted: safer default).
- Submit state and error union must be hand managed in component state (small cost, fully testable).

### Option 3: keep token in React state inside the MFA route

Store the pending token in route component state passed via router location state or a context provider, without a dedicated module.

**Pros**:

- Fewer moving parts than a dedicated holder.

**Cons**:

- Router location state is serializable and can leak into history or dev tools; a context provider still dies on refresh but adds coupling for no gain over a tiny holder module.
- The holder pattern is already proven in this codebase for the step up grant; deviating creates a second pattern for the same problem.

### Option 4: countdown deadlines stored as absolute timestamps in state

When a 429 arrives, store `lockedUntil = Date.now() + retryAfterSeconds * 1000` and tick a local timer.

**Pros**:

- Simple countdown implementation.

**Cons**:

- The stored deadline can drift from the server truth if `receivedAt` is ignored or the component remounts with stale state; deriving remaining time from `receivedAt + retryAfterSeconds` on every render is strictly more correct and equally simple.

## Rationale

Option 2 wins on security posture and consistency. The pending token is a bearer credential; memory only is the correct default for a classified system, and the refresh cost is one extra login, which is acceptable. The holder module mirrors the step up grant pattern already in `src/infrastructure/session.ts`, so there is one mental model for short lived credentials. Plain React state is sufficient because the forms have no nested fields, no async validation, and no cross field rules; react hook form would be dependency weight without payoff.

Derived countdowns are chosen over stored deadlines because `ApiError` already carries `receivedAt` and `retryAfterSeconds`; computing `remaining = retryAfterSeconds - (now - receivedAt) / 1000` on each render makes the countdown self correcting and eliminates a whole class of drift bugs. The countdown is deliberately component scoped: persisting it across navigation would require storing server error state somewhere, which is not worth the complexity for an advisory UI since the server re-enforces the lockout on the next attempt anyway. The five second fixed disable for non lockout 429s is a client convention chosen because the API sends no structured retry hint for that case; it is exported as `RATE_LIMIT_BACKOFF_SECONDS` and documented as a constant to revisit if the backend changes.

Logout is immediate rather than confirmed because the product spec describes a direct call and the action is low stakes; the real work is the teardown fix (epoch bump plus full cache clear) inherited from the spec 0003 review, which this feature's logout path is positioned to land.

## References

**Project sources** (verifiable, in this repo):

- `docs/reference/frontend-product-spec.md` sections 5.1, 5.2, 5.4: login fields and errors, MFA challenge behavior, logout flow
- `docs/reference/frontend-integration-guide.md`: auth endpoints, session cookie model, error shapes including `retry_after_seconds` and `reason`
- `docs/specs/0003-api-client-session-error-handling/index.md`: typed auth client, `ApiError` fields, session module, guards, and the two teardown majors this spec fixes
- `AGENTS.md`: stack, conventions, and the classified system posture

**Practices & standards**:

- OWASP session management guidance: short lived tokens in memory, HttpOnly session cookies, uniform credential failure messages
- Bearer token handling: never persist to web storage; clear on every exit path
- Derived state over stored deadlines for countdowns that must track a server enforced window
