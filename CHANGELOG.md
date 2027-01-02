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
- Vault Browse wired to `GET /v1/vault` end to end (see spec 0007): real rows with classification badge, owner (`You` for own documents), access badge with a shared-by tooltip, folder name or `Unfiled`, and timestamps; classification and owner filters compose into URL params with a debounced owner input, and the footer pager offers 25/50/100 page sizes with a `Showing X–Y of Z` range
- `/vault/:id` document detail card that resolves its row from router state or by paging `GET /v1/vault`, so reloads, bookmarks, and direct links render valid documents instead of a false not-found; skeleton while resolving and "Document not found" only for unreadable ids
- Role gate on `/vault` and `/vault/:id` via `RequireRole` with the `vault.browse` capability, redirecting admin and auditor sessions to their landing routes
- Backend free preview routes `/__vault` and `/__vault/doc/:id` that serve fixture rows through the query layer for UI work without a backend
- Desktop polish on the vault screen: dropped icons resolve to the nearest non overlapping spot instead of stacking, icons show a pointer cursor until dragged, and the explorer window stays fully inside the desktop while dragging
- Test coverage for vault browse: URL state parse and serialize edge cases, browse view mapping and folder join, filter param round trips, paging and past the end ranges, error retry and folders failure degradation, detail page with and without router state, and role guard redirects (201 tests)
- Document detail and owner actions (see spec 0008): `/vault/:id` renders classification, owner, access, folder, timestamps, and version info, resolving its row from router state or by paging the vault list so reloads and direct links work; owners get download (server filename with safe fallback naming and a step up notice on SECRET documents), new version upload with client side type and size checks, move to folder, and delete behind a confirmation dialog, while non owners get a read only view
- Server validation errors on document actions now map to the matching form field instead of a generic banner, including field errors the form does not know about
- Documents open inside the vault desktop window with a return to browse, on both the real route and the `/__vault` preview, and the desktop stays mounted across document navigation
- Test coverage for document detail actions: owner versus non owner views, every dialog's validation and error mapping, mutation invalidation, download filename edge cases, version info degradation, desktop document mode, and API client timeout and abort handling

### Removed

- The VIEWING AS CLEARANCE dropdown and the desktop Trash icon from the vault chrome; clearance now shows as a static `CLEARANCE: LVL n · NAME` label and trash lives only in the mock Trash view

### Fixed

- Enrollment confirm shows "Invalid code. Try again." on a 401 instead of a generic request failure
- Pages past the last page of vault results showed "Your vault is empty" instead of "No documents match."; the empty vault message now keys off the real total, not the current page's row count
- The vault empty state blamed filters even when the taskbar title search hid every row; it now shows "No titles match your search." for search caused empties
- API requests that stall now fail with a timeout error instead of leaving the interface waiting indefinitely, and a hung response body is covered by the same timeout
- Opening a document no longer refetches the full vault browse list and folder queries that the detail page does not need
- Downloaded filenames no longer mistake a dotted suffix like `.v2` for a real extension, so `Report.v2` correctly becomes `Report.v2.pdf`

### Security

- Enrollment QR code is rendered client side from the `otpauth_uri`; the server supplied `qr_svg` markup is no longer injected into the page, closing a markup injection path on the auth screen.
