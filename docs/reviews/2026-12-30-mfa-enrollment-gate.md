# Review, feat/mfa-enrollment-gate (9253c3d..865e8fc), 2026-12-30

**Reviewed by**: SWE-2 subagent, same model as author — degraded cross-model guarantee
**Scope**: 4 code files reviewed in depth (`src/presentation/auth/enroll-form.tsx`, `src/routes/auth.tsx`, `src/presentation/auth/enroll-form.test.tsx`, `src/presentation/guards.test.tsx`); docs/lockfile in range excluded per instructions; commit-range vs 9253c3d
**Verdict**: Approve with nits

## Summary

Feature 5 closes out the MFA enrollment gate: the server-supplied `qr_svg` is gone (replaced by client-side `QRCodeSVG` from `otpauth_uri`), confirm errors now get the full throttle treatment (`throttled` gates both input and submit, `authFailure` maps 401/429-locked/429-backoff/other), and `EnrollPage` gains a sign-out control wired to the shared `useSignOut` teardown. All three enroll-form findings from the spec-0004 review are genuinely fixed, and the new tests cover the AC list well, including storage hygiene and double-submit. No blockers or majors; a few edge-case minors around enroll/start response ordering and an untested AC-5 detail remain.

## Minor

### 🟡 Concurrent `enroll/start` responses can display an invalidated secret with no in-screen recovery, `src/presentation/auth/enroll-form.tsx:44-57`

**Problem**: The mount effect calls `mfaEnrollStart()` and applies whichever response resolves last (`setEnroll(data)` guarded only by the unmount `cancelled` flag, not by request ordering). The backend invalidates the previous pending secret on every start, so if two start requests overlap — React StrictMode's dev double-effect, or a fast unmount/remount where the abandoned request lands on the server after the live one — the UI can display a secret the server has already replaced. There is no "restart enrollment" affordance: confirm will keep returning 401 "Invalid code" and the only recovery is sign out + sign in again.

**Why it matters**: Low likelihood in production (single effect run per mount, retries are sequential after failure), but the failure mode is a silent trap on the one screen every user must pass through, in a classified system. A stale secret is indistinguishable from a wrong code to the user.

**Suggested fix**: Track a request sequence number (or `AbortController`) so only the latest start response is applied, and/or treat repeated confirm 401s after N attempts as a cue to re-run start. At minimum, ordering-guard the `.then` so an older response cannot overwrite a newer one.

### 🟡 `429 locked` without a positive `retry_after_seconds` fails silently and applies no throttle, `src/presentation/auth/errors.ts:21-30` (consumed by `enroll-form.tsx:80`)

**Problem**: `authFailure` computes `lockDeadline = receivedAt + seconds*1000` where `seconds` clamps a missing/non-positive `retryAfterSeconds` to `0`. The deadline equals `receivedAt`, so `useSecondsRemaining` returns 0, `throttled` is false, and `showFailure` (`enroll-form.tsx:40-42`) is false because the deadlines are non-null — the user sees no error at all, the input is cleared, and the form is immediately resubmittable against a locked account. The backend contract says `retry_after_seconds` is always present, but nothing client-side enforces that; a malformed or future-shaped 429 degrades to a silent no-op.

**Why it matters**: Pre-existing shared helper (login/MFA have the same edge), so not introduced by this diff — but enroll confirm is a new consumer and the spec's AC-5 assumes the locked path always produces visible throttle state. Server remains authoritative, so impact is UX/robustness, not security.

**Suggested fix**: When `reason === 'locked'` but `retryAfterSeconds` is absent or non-positive, fall back to a generic visible error (or a minimum backoff) rather than a zero-length deadline that hides the failure.

### 🟡 AC-5's "401 clears the input" and "typing cannot cancel the throttle" are implemented but unasserted, `src/presentation/auth/enroll-form.test.tsx`

**Problem**: `setCode('')` on confirm failure (`enroll-form.tsx:81`) has no test asserting the field is emptied after a 401; the a11y test checks the alert text only. Similarly, no test exercises typing during an active lockout — it is currently safe only because the input is `disabled` while `throttled` (`enroll-form.tsx:195`), which the tests do assert, but the specific AC-5/AC-9 interaction (attempted input must not clear `failure` or lift the throttle) is untested. This is the exact regression the prior review flagged in `mfa-form.tsx`, and enroll-form's `onChange` still contains a `setFailure` updater (`enroll-form.tsx:188-193`) whose correctness is unverified.

**Why it matters**: The throttle-persistence behavior is the subtlest part of this form; a future refactor of `onChange` could reintroduce the "type to cancel lockout" bug with a green suite.

**Suggested fix**: Add a test that types during the locked window (or asserts the input is disabled and `failure` survives a programmatic change attempt) and one asserting the code input is empty after a 401 confirm.

## Nits

- ⚪ `src/presentation/auth/enroll-form.tsx:188-193` — the `setFailure` updater reads `throttled` from the render closure; since the input is disabled while throttled this branch is unreachable in practice. Harmless defensive code, but it implies a protection that can't trigger.
- ⚪ `src/presentation/auth/enroll-form.test.tsx` (plain-429 test) — relies on real timers and a ~5s waitFor, adding seconds to every suite run; consider `vi.useFakeTimers()` with `userEvent` advanceTimers option if the suite grows.
- ⚪ `src/infrastructure/api/types.ts:22` — `MfaEnrollStart.qr_svg` remains required in the client type though unused; intentional per spec (API compatibility), noted only so it isn't "cleaned up" prematurely.
- ⚪ `docs/specs/0005-mfa-enrollment-gate/verify.md` — several AC checkboxes remain unchecked (AC-2 active/anonymous redirects, plain-429 confirm, AC-9 submit gating, AC-8 retry freshness, AC-11 manual pass); confirm the live `/check verify` pass happens before ship since unit tests don't cover every box.

## Strengths

- The XSS finding is closed by construction: `dangerouslySetInnerHTML` is fully removed, `qr_svg` is never read, and the test asserts `[data-server-qr]` is absent from the DOM — better than sanitization.
- Throttle parity with login/MFA is real, not cosmetic: `throttled` gates the submit button, the input, and the `onSubmit` guard; deadlines derive from `ApiError.receivedAt` so countdowns can't drift; and the "type cannot cancel lockout" hole from the prior review is closed by disabling the input outright.
- `EnrollPage` reuses `useSignOut` (logout call + `clearSessionState` + pending-auth clear + navigate), matching AC-7 exactly, and the test asserts both the `/auth/logout` call and the `/login` landing.
- Test additions are genuinely behavioral: fresh-secret-on-retry asserts the _new_ grouped secret renders, the storage-hygiene test scans both web-storage objects for the secret and `otpauth://`, and the double-submit test counts confirm invocations. The two new `guards.test.tsx` cases cover bootstrap pending/error states that were previously untested.

## Test coverage

Well covered for the AC list: client-side QR rendering, no `qr_svg` injection, secret/URI absent from web storage, start-failure retry with secret replacement, confirm success → role landing, confirm 403 generic error, plain-429 five-second backoff with re-enable, locked-429 countdown expiry clearing the alert, 401 invalid-code alert, double-submit suppression, sign-out teardown, and guard bootstrap states. Gaps noted above: 401 input-clearing unasserted, throttle-survives-input untested (mitigated by disabled input), and no test for `enroll/start` returning 429/403 (AC-8 says all start errors share the generic retry path — the catch-all covers it, but a 429-start case would lock the contract). Note: the suite could not be executed in this review environment (no Node runtime available); `verify.md` records `pnpm vitest run` as passing, which should be re-confirmed in CI.
