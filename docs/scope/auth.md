# Scope: Auth

Slice 1 of the tracer bullet: prove the pipe. A user can sign in, pass the MFA challenge or enroll, land on the right role surface, and the shell enforces session rules everywhere.

## Features

### 4. Sign in, MFA challenge & logout · needs a decision

Login, the 6 digit challenge with pending token countdown, lockout countdowns, and logout, all per spec sections 5.1, 5.2, and 5.4.
**Done when:** good credentials reach the right next screen (MFA, enroll gate, or role landing); bad credentials, lockout, and rate limit show the specified inline states; logout clears everything and returns to login.

- [ ] Design it (spec): `/architect sign in, mfa challenge & logout`

### 5. MFA enrollment gate · needs a decision

The hard gate for unenrolled users: QR from the server SVG, copyable secret, confirm code, and no other screen reachable until complete.
**Done when:** an authenticated user with `mfa_enrolled: false` is routed here and blocked from all protected routes; success flips the profile and lands on the role home; the secret is never persisted.

- [ ] Design it (spec): `/architect mfa enrollment gate`

### 6. App shell & session handling · needs a decision

The authenticated frame: top bar, role filtered left nav, landing routes per role, `/me` on load and on window focus, session expiry handling, and the alerts bell count.
**Done when:** each role sees only its nav items and landing route; a 401 anywhere routes to login with a toast; an unpredicted 403 refreshes `/me` once; the bell polls open alerts every 60 s only while visible (admin and auditor).

- [ ] Design it (spec): `/architect app shell & session handling`
