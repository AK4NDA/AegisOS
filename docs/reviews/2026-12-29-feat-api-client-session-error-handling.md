# Review, feat/api-client-session-error-handling, 2026-12-29

**Reviewed by**: review subagent (author model unknown)
**Scope**: 43 files, branch vs main (merge-base 3368e63)
**Verdict**: Changes requested

## Summary

This change lands spec 0003: a typed fetch client (`src/infrastructure/api/`), FastAPI `detail` unwrapping into `ApiError`, a central error action map, session bootstrap via `/auth/me` with a discriminated `SessionState`, in-memory step-up grant holder, deny-by-default gating helpers, TanSTack Query + React Router wiring, and a root error boundary. Test coverage is genuinely good (MSW-backed integration tests for client, session, guards, shell). The headline problem: session teardown does not clear the step-up grant or bump the session epoch, violating an explicit spec invariant (AC-5 / "Session teardown is atomic"). Secondary issues are a too-broad MFA-enrollment 403 matcher, non-JSON success bodies escaping the `ApiError` contract, and a typo'd MSW option that silently disables the unhandled-request guard in every test file.

## Major

### 🟠 Session teardown never clears the step-up grant or bumps the epoch, `src/presentation/session.ts:56`

**Problem**: `clearSessionState` only calls `markAnonymous()` and `queryClient.removeQueries({ queryKey: ['auth'] })`. It never calls `bumpSessionEpoch()` and never clears `grantSlot`. `bumpSessionEpoch` has zero production callers — it appears only in `src/infrastructure/session.test.ts`. Both logout (`useSignOut`, session.ts:77) and the global 401 handler (`configureErrorHandling` → `clearSession`, app.tsx:72) funnel through this function, so neither path satisfies AC-5's "cleared on logout, on 401, and on expiry" nor the spec invariant "one `clearSession()` clears the query profile, the step up grant, and bumps the session epoch together; there is no window where the grant outlives the session."

**Why it matters**: The step-up grant is a bearer credential for SECRET+ document content. As written, a grant minted under one login survives logout and any subsequent 401 within the same page lifetime (until `expiresAt`), and — because the epoch never increments — would even be readable under a _new_ login on the same tab. Nothing calls `setStepUpGrant` yet, so this is latent rather than live, but the next feature (download & step-up) will wire the setter and inherit a broken teardown contract. This is exactly the kind of invariant that must be correct before the consumer lands, not after.

**Suggested fix**: Make `clearSessionState` (or a single `clearSession` primitive it delegates to) atomically do all three: mark anonymous, remove/invalidate session queries, and clear the grant + bump epoch — e.g. call `bumpSessionEpoch()` (which already nulls `grantSlot`) inside `clearSessionState`. Add a test asserting `getStepUpGrant()` returns null after `clearSessionState` and after a simulated 401 dispatch.

### 🟠 `clearSessionState` leaves all non-auth query caches intact, `src/presentation/session.ts:58`

**Problem**: Only `['auth']` queries are removed. Every future domain query (`['vault', ...]`, `['documents', ...]`) will survive logout and session expiry in the QueryClient cache.

**Why it matters**: On a shared or unattended workstation, the next user (or an anonymous session) could be served stale classified-document data from cache without a refetch if `staleTime` hasn't elapsed. The spec's atomic-teardown invariant implies the session boundary should drop server state, not just the profile.

**Suggested fix**: `queryClient.clear()` (or removeQueries without a filter) on session teardown; document that per-domain caches are session-scoped.

## Minor

### 🟡 403 MFA-enrollment matcher is broader than the spec, `src/infrastructure/api/errors.ts:28`

**Problem**: `detailMentionsEnrollment` matches any string detail via `/mfa|enroll/i` — this fires on "MFA token expired", "enrollment closed", or any detail containing either substring, not just "mentioning MFA enrollment" as AC-3 requires. A 403 `step_up_required` or `insufficient_clearance` whose human-readable detail happens to mention MFA would wrongly navigate the user to `/mfa/enroll`.

**Why it matters**: Error routing is this feature's core contract; a false positive dumps an active user into the enrollment flow mid-task. Object-shaped details are matched exactly on `reason`, so only the string fallback is loose.

**Suggested fix**: Tighten the string match to enrollment-required phrasing (e.g. `/mfa.{0,20}enroll|enroll.{0,20}mfa/i`, or require both terms), and add a test that a 403 with an unrelated MFA mention does not navigate.

### 🟡 Non-JSON or empty 2xx bodies escape the `ApiError` contract, `src/infrastructure/api/client.ts:57`

**Problem**: `request` ends with `return (await res.json()) as T`. If the API returns 200/201 with an empty body or non-JSON (a proxy error page, a misconfigured route), `res.json()` throws a raw `SyntaxError` — not an `ApiError` — bypassing `dispatchApiError` entirely and violating the "every failure surfaces as a typed `ApiError`" contract (AC-2's spirit; AC-1/AC-2 cover transport failures).

**Why it matters**: Callers and the retry policy key off `error instanceof ApiError`; a `SyntaxError` gets zero retries semantics it shouldn't have, no `status`, and no dispatch. `apiRequestBlob` already avoids this by using `res.blob()`.

**Suggested fix**: Wrap the success-path `res.json()` in a try/catch and convert parse failures into `ApiError` (e.g. status 0 or a dedicated status with the raw text as detail), or check `content-length`/content-type before parsing.

### 🟡 MSW `onUnhandledFrame` is a typo for `onUnhandledRequest`, all test files

**Problem**: `server.listen({ onUnhandledFrame: 'error' })` appears in `client.test.ts:13`, `auth.test.ts:32`, `session.test.tsx:34`, `guards.test.tsx:64`, `shell.test.tsx:60` (and likely `types.test.ts`). MSW's actual option is `onUnhandledRequest`; the unknown key is ignored, so unhandled requests fall back to the default `'warn'` and pass through to the real network.

**Why it matters**: Tests intended to fail loudly on unmocked endpoints will instead attempt real fetches to `http://localhost:3000` — producing flakes, false passes, or slow timeouts rather than clear failures.

**Suggested fix**: Rename the option to `onUnhandledRequest: 'error'` everywhere.

### 🟡 `fieldErrorsFrom` drops numeric `loc` segments, `src/infrastructure/api/errors.ts:46`

**Problem**: `loc.filter((p) => typeof p === 'string')` silently discards integer indices that Pydantic emits for list fields (`['body', 'items', 0, 'name']` → field `'items.name'` instead of `'items.0.name'`).

**Why it matters**: For array-valued form fields the mapped field name loses the index, so per-field error display can't target the offending element — a real edge for upload/version forms this helper is built for.

**Suggested fix**: Keep numbers in the join (e.g. `String(p)` for number segments) rather than filtering them out.

### 🟡 Auth guards render login UI while bootstrap is unresolved, `src/presentation/guards.tsx:44`

**Problem**: `GuestOnly` returns `children` for `unknown` and `bootstrapError` states, so an already-authenticated user hitting `/login` on a slow or failing network sees the login form flash (and can interact with it) before the redirect fires.

**Why it matters**: Minor UX/logic wrinkle — a user could submit credentials against a session that turns out to be active, and the "coming soon" placeholder makes the flash mostly cosmetic today, but the pattern will matter once real login forms land.

**Suggested fix**: For `unknown`, render the same skeleton `SessionScreen` uses; for `bootstrapError`, either render children (anonymous is the safe default) or a small inline notice — decide deliberately rather than by fallthrough.

## Nits

- ⚪ `src/infrastructure/api/errors.ts:1` — `import type { ToastInput } from '../../components/ui/toast'` points infrastructure → presentation, against the stated inward-only dependency rule. It's type-only (erased at runtime) and the runtime dep is injected via `configureErrorHandling`, but the layering smell is real; consider moving `ToastInput` to a neutral types module.
- ⚪ `src/components/ui/toast.tsx:57` — `toast` derives the item id from `nextId` state; two `emitToast` calls in the same tick (e.g. concurrent 401 + 429 dispatches) can collide on id, producing duplicate React keys and a shared 5s timeout that removes both. A `useRef` counter avoids it.
- ⚪ `src/infrastructure/api/client.ts:17` — `{ ...headers }` only works for plain-object headers; a `Headers` instance or tuple array would be silently dropped. Acceptable for now since no caller passes headers, but worth a comment or normalization.
- ⚪ `src/infrastructure/api/types.ts:33` — `ApiError` message for object details is the generic `API error ${status}`; including a short serialization of `detail` would make logs/monitoring more useful without leaking bodies.
- ⚪ `src/presentation/guards.tsx` — there is no capability-aware route guard; `can()` is only used to filter nav items in `AppShell`. Every authenticated role can currently navigate to any `*` path (all render `PlaceholderPage`). Fine while routes are placeholders, but the pattern should be established before real screens land or deny-by-default will be nav-cosmetic only.
- ⚪ `src/infrastructure/api/client.ts` — spec names the helpers `request` / `requestBlob` / `requestForm`; implementation ships `apiGet`/`apiPost`/`apiPatch`/`apiDelete`/`apiRequestBlob`/`apiUpload`. Naming divergence is harmless internally but will confuse anyone reading the spec table.

## Strengths

- Excellent spec-to-code traceability: every AC maps to a concrete mechanism, and the error action map (`errors.ts`) is a clean single point for 401/403/429/500/422 routing with idempotent global effects.
- `ApiError` parsing is thorough — `reason`, `retry_after_seconds`, `challenge_token`, `grant_token`, `expires_in`, and `receivedAt` are all extracted from object details, and `status: 0` cleanly models network failure for the retry predicate.
- Config validation (`config.ts`) is genuinely fail-fast and covers the credential/query/hash injection cases for `VITE_API_BASE_URL`; tests cover the matrix.
- Test suite is strong where it counts: MSW integration tests exercise real fetch/QueryClient paths (bootstrap states, guard redirects, retry-then-recover, role-filtered nav, sign-out), not just mocks of mocks.
- Deny-by-default gating (`can` returns false for unknown roles/capabilities, `clearanceAtLeast` rejects non-integers) is implemented and tested exactly as the security model requires.

## Test coverage

Well covered: transport (credentials, JSON/FormData/blob, 204, network failure), error unwrapping, action-map routing per status/reason, config validation, gating matrix, session bootstrap states, guard redirects, shell nav filtering, error boundary. Gaps: (1) no test that session teardown clears the step-up grant or bumps epoch — the missing production wiring would have been caught by one; (2) no test for non-JSON success bodies; (3) no test that a non-enrollment 403 string detail does not navigate to `/mfa/enroll`; (4) `fieldErrorsFrom` has no case with numeric `loc` segments.
