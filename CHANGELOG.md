# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Typed API client for the `/v1` backend: one fetch wrapper with cookie credentials, JSON/FormData/blob body support, FastAPI `detail` unwrapping, and a typed `ApiError` carrying status, reason, retry-after, and step-up fields (see spec 0003)
- Central API error routing: 401 clears the session and redirects to `/login`, MFA enrollment 403s route to `/mfa/enroll`, 429 lockout and rate limit, integrity failures, and 422 field errors all surface through one action map
- Session bootstrap from `/v1/auth/me` with `unknown`, `anonymous`, `enrolling`, `active`, and `bootstrapError` states plus manual retry, backed by TanStack Query (30s staleTime, refetch on window focus, one retry on network failure only)
- In-memory step-up grant holder keyed to a session epoch, cleared atomically on logout, 401, and expiry
- Role-based gating helpers `can()` and `clearanceAtLeast()` with the full capability matrix, React Router route table with auth guards, a guarded app shell, and a root error boundary
- Sign in, MFA challenge, and logout flow wired to the real auth endpoints (see spec 0004): inline states for bad credentials, account lockout, and rate limits with live countdowns, six digit auto submit, pending token expiry redirect, and session teardown that clears the pending token, step up grant, and query cache
- MFA enrollment screen: QR code from the server, copyable manual setup key, and code confirmation before landing on the role home
- Stitch mockup reskin for the auth screens and the vault OS desktop, built on a shared `AuthFrame` chrome
- Global light and dark theme system: Tactical Obsidian design tokens, dark by default with a warm sand light palette, persisted choice, pre paint application, and a toggle in every screen's chrome
- Dev only preview routes (`/__login`, `/__mfa`, `/__enroll`, `/__vault`, `/__gallery`) for inspecting UI without a backend
- Sign out control on the vault taskbar so the officer landing route can log out
- Lockout and rate limit throttles that disable the auth forms until the server deadline and survive user input
- Test coverage for the auth flows, pending token holder, countdown helpers, error mapping, theme toggle, and vault interactions (137 tests)
- MFA enrollment gate contract (see spec 0005): unenrolled sessions are held on `/mfa/enroll` across every guarded surface, the QR code is generated client side from the `otpauth_uri`, the TOTP secret stays in component state only, and the screen offers a sign out escape hatch with the same teardown as everywhere else
- Enrollment form now enforces the same lockout and rate limit throttles as login and the MFA challenge, including deadline aware countdowns that survive user input
- Test coverage for the enrollment gate: client side QR rendering, secret hygiene, start retry freshness, sign out teardown, throttle expiry, guard bootstrap states, and double submit suppression (149 tests)
- App shell session handling (see spec 0006): alerts bell in the top bar showing the live open alert count (capped at 99+) for admin and auditor, polling the new unaudited `GET /v1/alerts/open-count` every 60 seconds only while the tab is visible and refetching on focus
- User menu in the shell top bar with Profile and Log out, replacing the standalone logout button; the header falls back to the username when `display_name` is null
- Role based route guards on every mapped shell path (`/search`, `/shared`, `/folders`, `/users`, `/audit`, `/alerts`, `/profile`) redirecting to the role landing route, with nav items, bell visibility, and guard decisions updating live when a `/me` refetch returns a changed role
- Unpredicted 403 responses (anything but `mfa_enrollment_required`) trigger exactly one `/me` refetch per session so privilege changes take effect without re-login
- Test coverage for the shell work: role change redirects and nav updates, display name fallback, menu navigation, path map edges, forbidden refresh rearm, and once per epoch 403 wiring (167 tests)

### Fixed

- Enrollment confirm shows "Invalid code. Try again." on a 401 instead of a generic request failure

### Security

- Enrollment QR code is rendered client side from the `otpauth_uri`; the server supplied `qr_svg` markup is no longer injected into the page, closing a markup injection path on the auth screen.
