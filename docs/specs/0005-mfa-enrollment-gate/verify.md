# Verify: MFA enrollment gate · spec 0005 · updated 2026-12-30

_Steps derived from spec 0005 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [x] Log in as an unenrolled user (`mfa_enrolled: false`): lands on `/mfa/enroll`; visiting `/vault`, `/login`, or any protected path while enrolling redirects back to `/mfa/enroll` → AC-1
- [ ] `/mfa/enroll` with an active session redirects to `landingPathFor(role)`; anonymous session redirects to `/login`; bootstrap states show the session screen → AC-2
- [x] On mount the screen calls enroll/start and renders a client generated QR SVG from `otpauth_uri` plus the manual secret in groups of four with a working copy control → AC-3
- [x] The DOM contains no server supplied markup for the QR (`qr_svg` unused) → AC-10
- [x] Six digit confirm calls enroll/confirm `{ code }`; success lands on the role home with `mfa_enrolled: true` → AC-4
- [x] Confirm 401 shows "Invalid code. Try again." and clears the input → AC-5
- [x] Confirm 429 `locked` shows the lockout message with a live countdown and disables the form until the deadline; typing cannot cancel the throttle → AC-5, AC-9
- [ ] Confirm plain 429 disables for the fixed backoff window; confirm 403 and other failures show the generic inline error → AC-5
- [ ] Submit stays disabled until six digits, during flight, and during any throttle → AC-9
- [x] localStorage and sessionStorage contain no secret or `otpauth_uri` after render and after confirm → AC-6
- [x] Sign out control in the page header runs the full teardown (logout call, session clear, pending auth clear) and lands on `/login` → AC-7
- [ ] Enroll start failure shows the inline error with retry; retry calls start again and shows a fresh secret → AC-8
- [ ] Inputs labelled, errors in `role="alert"`, controls keyboard operable, color never the only signal → AC-11

## Commands

- [x] `pnpm typecheck` → clean → all ACs
- [x] `pnpm lint` → no new warnings → AC-11
- [x] `pnpm vitest run` → all tests pass, including `src/presentation/auth/enroll-form.test.tsx`, `src/presentation/guards.test.tsx` → all ACs

## Acceptance-criteria coverage

| AC    | Covered by               |
| ----- | ------------------------ |
| AC-1  | steps 1; guards.test.tsx |
| AC-2  | step 2; guards.test.tsx  |
| AC-3  | step 3                   |
| AC-4  | step 5                   |
| AC-5  | steps 6-8                |
| AC-6  | step 10                  |
| AC-7  | step 11                  |
| AC-8  | step 12                  |
| AC-9  | steps 7, 9               |
| AC-10 | step 4                   |
| AC-11 | step 13                  |
