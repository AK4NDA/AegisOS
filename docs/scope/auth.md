# Scope: Auth

Slice 1 of the tracer bullet: prove the pipe. A user can sign in, pass the MFA challenge or enroll, land on the right role surface, and the shell enforces session rules everywhere.

## Features

### 4. Sign in, MFA challenge & logout · done

Login, the 6 digit challenge with pending token countdown, lockout countdowns, and logout, all per spec sections 5.1, 5.2, and 5.4.
**Done when:** good credentials reach the right next screen (MFA, enroll gate, or role landing); bad credentials, lockout, and rate limit show the specified inline states; logout clears everything and returns to login.

- [x] Design it (spec): `/architect sign in, mfa challenge & logout`
- spec [0004](../specs/0004-sign-in-mfa-logout/index.md) · code in `src/routes/auth.tsx`, `src/presentation/auth/`, `src/infrastructure/pending-auth.ts`
- [x] Build it: `/develop sign in, mfa challenge & logout`
  - [x] Pending token holder + session teardown hardening (epoch bump, full cache clear, pending clear on 401, `useSignOut` owns navigation)
  - [x] Login screen: fields, submit gating, 401/429 locked/429 rate limit/network inline states with countdowns, success routing
  - [x] MFA challenge screen: six digit auto submit, pending lifetime countdown, wrong code/lockout handling, expiry redirect
  - [x] Strings, accessibility, and test coverage for every AC
- [x] Verify it: `/check verify sign in, mfa challenge & logout`
- [x] Test it: `/test sign in, mfa challenge & logout`
- [x] Review it (fresh model): `/check review sign in, mfa challenge & logout` — same-model degraded review, findings fixed in `fix: address review findings on auth flow`
- [x] Document it: `/document sign in, mfa challenge & logout` — changelog entry under Unreleased (CHANGELOG.md is gitignored, local only)

### 5. MFA enrollment gate · done

The hard gate for unenrolled users: client side QR from `otpauth_uri`, copyable secret, confirm code, a sign out escape hatch, and no other screen reachable until complete.
**Done when:** an authenticated user with `mfa_enrolled: false` is routed here and blocked from all protected routes; success flips the profile and lands on the role home; the secret is never persisted.

- [x] Design it (spec): `/architect mfa enrollment gate`
- spec [0005](../specs/0005-mfa-enrollment-gate.md) · code in `src/presentation/auth/enroll-form.tsx`, `src/routes/auth.tsx`, `src/presentation/guards.tsx`
- [x] Build it: `/develop mfa enrollment gate`
  - [x] Client side QR via `qrcode.react` `QRCodeSVG` from `otpauth_uri`; `qr_svg` no longer injected
  - [x] Sign out control in the `EnrollPage` header wired to `useSignOut`
  - [x] Confirm 401 now shows the invalid code message; throttles and double submit verified
  - [x] Tests: client side QR, secret hygiene, start retry freshness, sign out teardown, double submit (142 total green)
- [x] Verify it: `/check verify mfa enrollment gate` — live pass on AC-1 to AC-4, AC-6, AC-7, AC-9; AC-5 plain-429/403, AC-8 retry, AC-11 a11y locked by unit tests only
- [x] Test it: `/test mfa enrollment gate`
- [x] Review it (fresh model): `/check review mfa enrollment gate` — same-model degraded review, approve with nits, findings in `docs/reviews/2026-12-30-mfa-enrollment-gate.md`
- [x] Document it: `/document mfa enrollment gate` — changelog entry under Unreleased (CHANGELOG.md is gitignored, local only)

### 6. App shell & session handling · done

The authenticated frame: top bar, role filtered left nav, landing routes per role, `/me` on load and on window focus, session expiry handling, and the alerts bell count.
**Done when:** each role sees only its nav items and landing route; a 401 anywhere routes to login with a toast; an unpredicted 403 refreshes `/me` once; the bell polls open alerts every 60 s only while visible (admin and auditor).

- [x] Design it (spec): `/architect app shell & session handling`
- spec [0006](../specs/0006-app-shell-session-handling.md) · code in `src/routes/shell.tsx`, `src/presentation/guards.tsx`, `src/infrastructure/api/errors.ts`, backend `app/api/alerts.py` in project beta
- [x] Build it: `/develop app shell & session handling`
  - [x] Backend `GET /v1/alerts/open-count` in project beta (COUNT, no audit write, role gated) — AC-7 (backend commit `352659c` in project-beta)
  - [x] Alerts count query layer + `AlertsBell` in the top bar (60 s visible polling, focus refetch, `99+` cap) — AC-1, AC-8, AC-9
  - [x] User menu (Profile, Logout) replacing the standalone logout button — AC-1
  - [x] `RequireRole` guard + path capability map on the `AppShell` wildcard child — AC-10, AC-11
  - [x] Unpredicted 403 triggers one `/me` refetch per session epoch — AC-6
- [x] Verify it: `/check verify app shell & session handling`
- [x] Test it: `/test app shell & session handling`
- [x] Review it (fresh model): `/check review app shell & session handling`
- [x] Document it: `/document app shell & session handling`
