# Review, feat/sign-in-mfa-challenge-logout, 2026-12-30

**Reviewed by**: SWE-2 Flash subagent, same model as author — degraded cross-model guarantee
**Scope**: 15 files reviewed in depth (auth routes, presentation/auth/*, pending-auth, session teardown, app guards, strings) plus cross-cutting check of sibling vault/theme/preview work; branch vs merge-base 6b51e27
**Verdict**: Changes requested

## Summary

Feature 4 delivers a clean, spec-faithful sign-in flow: memory-only pending token holder, derived (never stored) lockout/backoff countdowns, uniform credential errors, atomic session teardown that fixes both spec-0003 majors, and genuinely good MSW/Testing-Library coverage of the AC list. The auth code itself is in good shape. The one significant problem is at the routing seam: the officer landing route `/vault` renders the sibling mock desktop outside `AppShell`, so the primary role has no reachable logout — undermining AC-8's user-facing goal until the real vault UI lands. A few smaller deviations (MFA lockout throttle defeated by input clearing, enroll form ignoring its own countdown deadlines, unsanitized `qr_svg` injection) round out the findings.

## Major

### 🟠 Officer landing route `/vault` has no logout or shell, `src/presentation/app.tsx:57-64` + `src/routes/vault.tsx:474-477`

**Problem**: `landingPathFor('user')` returns `/vault` (domain/gating.ts:63, spec AC-2), and the new `/vault` route renders `VaultDesktopSession` → `VaultDesktop` directly under `RequireAuth` — outside `AppShell`. `AppShell` is the only place `useSignOut` is wired (shell.tsx:51). `VaultDesktop` contains no logout/sign-out control (grep for logout/sign.out in vault.tsx and previews.tsx returns nothing).

**Why it matters**: After a successful login as role `user` — the primary persona of this classified system — the user lands on a screen with no way to sign out. AC-8's teardown mechanism works and is tested, but it is unreachable for exactly the role that lands there. Admin/auditor land on `/users`/`/audit` which do render `AppShell`, so this is role-asymmetric. This is sibling UI work, but it is the live landing route, so it is a cross-cutting auth-flow defect, not just mock polish.

**Suggested fix**: Either render `/vault` inside `AppShell` (move it under the `/` layout route or nest it), or add a sign-out affordance to `VaultDesktop`'s chrome that calls `useSignOut`. If the desktop is intentionally chromeless, at minimum confirm the real vault feature will restore the shell before this ships to users.

## Minor

### 🟡 Typing in the MFA code field silently cancels the lockout throttle, `src/presentation/auth/mfa-form.tsx:71-78`

**Problem**: `onCodeChange` calls `setFailure(null)` on every keystroke. `throttled` is derived from `failure?.lockDeadline/backoffDeadline`, so the moment the user types after a 429 `locked` or rate-limit response, the failure (and its countdown) is wiped and `throttled` becomes false — a fresh six-digit entry auto-submits immediately, inside the lockout window. AC-3/AC-7 require the form to stay disabled until the deadline.

**Why it matters**: The server still enforces lockout, so no security breach, but the client-side contract ("disables the form until it reaches zero") is defeated by ordinary user interaction, and each premature submit burns another attempt against a locked account. The lockout countdown UI also disappears on first keystroke, which reads as the lockout being lifted.

**Suggested fix**: Keep the failure (or at least its deadlines) until the countdown reaches zero — e.g. only clear `failure.message`-style display state, or track deadlines separately from the dismissible error, or skip auto-submit/submit while `lockRemaining > 0 || backoffRemaining > 0` computed from a deadline that survives input.

### 🟡 EnrollForm computes but never enforces its countdown deadlines, `src/presentation/auth/enroll-form.tsx:36,189-212`

**Problem**: The component derives `lockRemaining` for display but the submit button is gated only on `submitting || !enroll || code.length !== 6` — there is no `throttled` check and `backoffDeadline` (plain 429) is ignored entirely. `onChange` also clears `failure`, same pattern as the MFA bug above.

**Why it matters**: Spec 0004 nominally leaves enrollment to feature 5, but this branch ships a working `EnrollForm` routed at `/mfa/enroll`; on a 429 `locked` the countdown text renders while the form stays fully submittable, inconsistent with the login/MFA behavior established in the same diff.

**Suggested fix**: Add the same `throttled` disable to the submit path and honor `backoffDeadline`, or explicitly descope enroll error handling to feature 5 and strip the partial implementation.

### 🟡 `dangerouslySetInnerHTML` renders server-supplied `qr_svg` unsanitized, `src/presentation/auth/enroll-form.tsx:120-127`

**Problem**: `enroll.qr_svg` from `POST /auth/mfa/enroll/start` is injected raw. `<script>` won't execute via innerHTML, but SVG event-handler attributes (e.g. `onload`) inserted this way can, so a compromised or buggy API response becomes stored XSS in an auth-adjacent page.

**Why it matters**: Low likelihood (first-party TLS API), but this is a classified system whose posture is explicitly non-negotiable, and the fix is cheap: sanitize the SVG (allowlist tags/attributes) or render the otpauth URI as a QR generated client-side instead of trusting server HTML.

**Suggested fix**: Sanitize `qr_svg` before injection (e.g. DOMPurify with an SVG profile) or generate the QR client-side from `otpauth_uri`, which the payload already provides.

### 🟡 Lockout "disables the form" only disables submit, `src/presentation/auth/login-form.tsx:43,96,113`

**Problem**: AC-3 says the form is disabled until the countdown reaches zero; implementation disables only the submit button — username/password inputs and the visibility toggle stay editable during lockout and backoff.

**Why it matters**: Minor spec deviation with little practical impact (values can be edited but not submitted), but it is the kind of thing a strict AC check will flag. Consider whether "form disabled" was meant literally; if so, disable the inputs too.

## Nits

- ⚪ `src/strings.ts:42-46` — new keys `auth.username`, `auth.password`, `auth.mfaCode`, `auth.mfaCodeHint`, `auth.useDifferentAccount`, `auth.mfaExpiresIn` are never referenced; dead copy (the forms use `usernameId`/`passcode`/`mfaCodeLabel`/`backToSignIn` instead).
- ⚪ `src/infrastructure/pending-auth.ts:11-14` — `subscribePendingAuth` has no production consumer (tests only). Spec-mandated mirror of session.ts, so acceptable, but it's currently dead API surface.
- ⚪ `src/presentation/auth/countdown.ts:14-18` — the interval self-clears on deadline pass but keeps ticking once more; harmless, just noting the cleanup relies on the callback rather than the effect deps.
- ⚪ `src/routes/auth.tsx:35,48,63` — hardcoded `AUDIT: AUD-2026-1219-88xx` footer strings look like design-mock breadcrumbs; fine for now, but confirm they aren't meant to be real audit references before ship.

## Strengths

- `pending-auth.ts` is a textbook mirror of the session grant pattern: memory-only, lazy expiry on read without notify, unsubscribe-returning subscribe — and `clearSessionState` now tears down pending token + step-up grant + full query cache atomically, fixing both spec-0003 majors with a real regression test (session.test.tsx:105).
- Countdown deadlines are derived from `ApiError.receivedAt`/`retryAfterSeconds` per render, never stored — countdowns cannot drift from server truth, exactly as the spec's key invariant requires.
- Error mapping (`errors.ts`) cleanly covers 401/429-locked/429-backoff/0/other with unit tests for every branch including the clamp cases; route tests exercise the full MSW loop including request body shape for MFA verify.
- `useSignOut` owning navigation removes the double-navigate, and logout-failure-still-clears is preserved.

## Test coverage

Strong for the AC list: login gating/401/mfa_required/direct-profile/enroll-routing, lockout countdown re-enable, 5s backoff, network error, mfa_expired router-state notice, MFA auto-submit + wrong-code + token discard + expiry redirect, enroll start/confirm happy path, and pending-auth holder edge cases (lazy expiry, non-positive TTL, subscribe/unsubscribe). Gaps worth noting: no test for 429 on `/auth/mfa/verify` (the lockout-during-challenge path that finding #1 affects), no test for enroll failure/retry or the `loadFailed` path, no explicit paste-of-six-digits or double-submit test, and no test asserting the pending token is absent from web storage (the AC-9 invariant is only implicitly covered). None of these are blocking given the live `/check verify` pass, but the MFA-verify-429 gap sits directly on a Minor finding.
