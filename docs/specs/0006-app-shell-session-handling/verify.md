# Verify: app shell & session handling (spec 0006)

Live pass run 2026-12-30 against the rebuilt compose backend (includes the
uncommitted `open-count` endpoint) and the Vite dev server on :5173, driven
over CDP in headless Chromium. Sessions: `verify-admin6`, `verify-admin7`
(no `display_name`), `verify-officer6` (user), `verify-auditor6`, all
enrolled via the real MFA flow. Screenshots in `/tmp/shots6/`.

## UI steps

- [x] Admin sign in: top bar shows product name, display name, ADMIN badge,
      no clearance badge, theme toggle (`aegisos-theme` localStorage, dark
      default, toggle flips to `light`), bell (`aria-label` "Alerts, N open"),
      user menu trigger. `verify-admin7` (display_name null) shows username
      `verify-admin7` instead. → AC-1
- [x] User menu opens (pointer and keyboard: Enter opens, Escape closes and
      returns focus to trigger), contains Profile and Log out; Profile →
      `/profile`; Log out → full teardown → `/login`, `/me` then 401. → AC-1
- [x] Nav per role: admin = Users, Alerts, Profile; auditor = Audit log,
      Alerts, Profile; officer = Vault, Search, Shared with me, Folders,
      Profile. Officer header shows USER badge + UNCLASSIFIED clearance badge;
      admin/auditor show no clearance badge. → AC-2, AC-1
- [x] Bell badge shows live open count (`Alerts, 30 open`), click navigates
      to `/alerts`. → AC-8, AC-9
- [x] Open count went 22 → 25 after a denied document read (clearance
      dropped post upload); badge reflects it on next poll. Visible tab: exactly
      1 `/open-count` request per ~65 s window. Tab hidden
      (`visibilityState: hidden` confirmed): 0 requests in 65 s. Refocus:
      exactly 1 request (focus refetch). → AC-7, AC-8
- [x] Direct URLs: officer `/users` → `/vault`, `/audit` → `/vault`; admin
      `/search` → `/users`, `/audit` → `/users`; `/vault` renders outside the
      shell unguarded for every role. → AC-10
- [x] Session revoked server side (`POST /v1/users/{id}/sessions/revoke`,
      204): next app navigation showed session expired toast and landed on
      `/login`. → AC-5
- [x] Auditor demoted to `user` mid session via admin PATCH: next bell poll
      got 403, exactly 1 `/v1/auth/me` refetch fired, role updated without
      reload, guard redirected `/audit` → `/vault`, bell and admin nav gone.
      Role restored after. → AC-6, AC-11
- [x] Officer session: no bell rendered, zero `/open-count` requests across
      the whole session. → AC-8
- [x] Forced `/open-count` failure (CDP Fetch interception): bell renders
      with plain "Alerts" label, no badge, no error UI, page unaffected. → AC-9

## API steps

- [x] `GET /v1/alerts/open-count`: admin 200 `{"open_count":25}`, auditor
      200, enrolled `user` 403 `forbidden`, anonymous 401, unenrolled session
      403 `mfa_enrollment_required`. `audit_log` row count identical (460 → 460) across the call. → AC-7

## Command checks

- [x] `pnpm typecheck` clean, `pnpm lint` warnings only (pre-existing),
      `pnpm vitest run` 161/161. Backend `uv run pytest tests/test_alerts.py`
      20/20, `ruff check` clean. → all ACs

## Not exercised live (unit test coverage only)

- Badge `99+` cap (needs >99 open alerts; display clamp unit tested)
- Zero-count badge suppression (demo DB always has open alerts; unit tested)
- Second unpredicted 403 producing no second `/me` refetch (flag logic unit
  tested; live run showed exactly one refetch for the first 403)
- Arrow-key menu navigation detail (Enter/Escape proven live; Radix arrow
  handling is library behavior plus unit tests)
