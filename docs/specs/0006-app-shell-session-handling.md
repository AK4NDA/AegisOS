# 0006. App shell and session handling

**Date**: 2026-12-30
**Status**: Accepted

## Summary

This spec pins down the authenticated frame every signed in user lives in: the top bar with the alerts bell, the role filtered left nav, per role landing routes, session refresh on window focus, and what happens when the API says 401 or 403. Most of it already exists from specs 0003 and 0004; this spec adds the missing pieces: a dedicated open alert count endpoint in the backend, a bell that polls it, a user menu in the top bar, route level role guards, and a bounded `/me` refresh on unexpected 403s. One small backend change in project beta is part of the build.

## Context

The shell, guards, and session plumbing were built incrementally across features 1 through 5 and work, but the contract was never written down. The scope row for feature 6 says "needs a decision" because several behaviors are currently implied by code rather than specified: the alerts bell does not exist, the product spec asks for a user menu the shell does not have, direct URLs bypass the role filtered nav, and an unexpected 403 currently does nothing outside the MFA enrollment redirect.

Two forces shaped the interview. First, the backend alert feed returns pages with no total count, so the bell's open count needs a new read path, and the list endpoint writes an audit row per call which makes naive polling expensive. Second, the product spec's top bar describes a user menu and an alerts bell that the current shell only half implements. Without a spec, `/develop` would invent the count source, the poll cadence details, and the 403 recovery semantics differently than the backend expects.

One boundary is explicit: `/vault` currently renders the standalone `VaultDesktop` prototype (seed data, its own header) outside `AppShell`, and it is the `user` landing route. This spec leaves that route standalone; the shell contract applies to the `AppShell` routes, and the real vault feature adopts the frame when it is built.

## Requirements

**User stories**:

- As an admin or auditor, I want a bell showing my open alert count so that I notice security events without opening the feed.
- As any signed in user, I want the nav and top bar to show only what my role allows so that the interface matches my permissions.
- As any signed in user, I want a stale session or a mid session role change to resolve cleanly so that I am never stuck on a screen my role cannot use.

**Acceptance criteria** (the contract, each criterion is IDed and independently checkable):

- **AC-1**: The top bar shows the product name, the user's display name (falling back to `username` when `display_name` is null), a role badge, a clearance badge only when `profile.role === 'user'`, the theme toggle (state from `localStorage` key `aegisos-theme`, default `dark`, via `src/infrastructure/theme.ts`), a user menu containing Profile (navigates to `/profile`) and Logout (runs the full sign out teardown) that is keyboard accessible (Escape closes and returns focus to the trigger, arrow keys move between items, Enter activates), and an alerts bell only when the profile holds `alerts.read`.
- **AC-2**: The left nav renders only items whose capability `can(profile.role, item.capability)` allows; the Alerts item is hidden for `user` because the backend denies officers on `/v1/alerts`.
- **AC-3**: After login, MFA verify, and MFA enroll confirm, the user lands on `landingPathFor(profile.role)`; `RequireAuth` sends `anonymous` to `/login` and `enrolling` to `/mfa/enroll`; `GuestOnly` and `EnrollGuard` redirect `active` sessions to the landing route.
- **AC-4**: `/v1/auth/me` is fetched on app load through the session query and refetched on window focus (`refetchOnWindowFocus`).
- **AC-5**: Any API 401 outside the auth paths clears session state, shows the `error.sessionExpired` toast, and navigates to `/login`; 401s on `/login`, `/mfa`, and `/mfa/enroll` stay on the form.
- **AC-6**: An unpredicted 403 (any 403 whose detail is not `mfa_enrollment_required`) triggers exactly one `/v1/auth/me` refetch per session; the one shot flag resets when the session is cleared; the `mfa_enrollment_required` 403 still navigates to `/mfa/enroll`.
- **AC-7**: `GET /v1/alerts/open-count` exists in project beta, returns `{ open_count: number }` counting alerts with `state = 'open'`, requires admin or auditor (401 anonymous, 403 for `user`, and the standard `mfa_enrollment_required` 403 for unenrolled admin or auditor sessions since the route is not in `ENROLLMENT_EXEMPT_PATHS`), and writes no audit row: the service function runs the COUNT and returns without calling `audit.append`.
- **AC-8**: The bell polls `GET /v1/alerts/open-count` on a 60 second interval (a single named constant, not configurable) only while the document is visible, refetches once on window focus, and never polls for roles without `alerts.read` or while the tab is hidden. Implementation: a TanStack Query `useQuery` with `refetchInterval: 60_000`, `refetchIntervalInBackground: false`, and `refetchOnWindowFocus: true`; the query client focus manager treats a hidden tab as unfocused, which pauses interval fetches until focus returns.
- **AC-9**: The bell shows the open count capped at `99+`, exposes the count in its accessible name, navigates to `/alerts` on activation, and renders no badge when the count is zero or the fetch fails.
- **AC-10**: A direct URL to a role restricted path under `AppShell` (the wildcard child covering `/search`, `/shared`, `/folders*`, `/users*`, `/audit*`, `/alerts`, `/profile`, and any other mapped path) redirects to `landingPathFor(profile.role)` when the profile lacks the path's capability; paths with no capability mapping render the placeholder as today. The standalone `/vault` route sits outside `AppShell` and is not guarded by `RequireRole` in this feature.
- **AC-11**: When a `/me` refetch returns a changed role, the nav items, landing behavior, bell visibility, and `RequireRole` decisions update without a reload; a user demoted while sitting on a now forbidden path is redirected to the new landing route because the guard reads the profile reactively. (Capabilities are a static client side map in `src/domain/gating.ts`, not server data, so only role changes can occur.)

## Options considered

### Option 1: Dedicated count endpoint, client side role guards, bounded 403 refresh (chosen)

Add `GET /v1/alerts/open-count` to project beta as a thin COUNT query with no audit write, add a `RequireRole` guard driven by a path to capability map, replace the logout button with a user menu, and make the 403 handler refresh `/me` once per session.

**Pros**:

- The count is exact at any volume and costs one indexed COUNT per poll
- No audit spam: the feed keeps its `alert.list` audit, the poll stays silent
- Route guards close the direct URL gap the nav filter leaves

**Cons**:

- Touches two repos; the backend endpoint must ship before the bell works live
- The once per session flag is one more piece of session state to reset correctly

### Option 2: Reuse the list endpoint and count client side

Poll `GET /v1/alerts?state=open` with a large limit and count `items` in the client.

**Pros**:

- Zero backend changes

**Cons**:

- Wrong once open alerts exceed the page limit, and each poll pays the `alert.list` audit write plus row transfer
- The count silently under reports exactly when it matters most

### Option 3: Total field on AlertPage plus audit every poll

Extend `AlertPage` with a total and let the count ride the existing list call, auditing like the feed.

**Pros**:

- One endpoint serves feed and badge

**Cons**:

- Every feed page load pays for a COUNT it does not need, and every 60 s poll writes an audit row, flooding the hash chained log with roughly 1400 entries per day per admin session

## Decision

**Chosen option**: Option 1: Dedicated count endpoint, client side role guards, bounded 403 refresh.

The bell gets a purpose built `GET /v1/alerts/open-count` returning `{ open_count }` for admin and auditor only, with no audit write per poll. The shell gains a `RequireRole` guard mapped from path to capability, a user menu in the top bar, and the error dispatcher refreshes `/me` exactly once per session on an unpredicted 403.

**Implementation skills**: `tanstack-query` (`thongdn-it/react-agent-skills`, `.agents/skills/tanstack-query/`) · `react` (`thongdn-it/react-agent-skills`, `.agents/skills/react/`) · `feature-arch` (`thongdn-it/react-agent-skills`, `.agents/skills/feature-arch/`)

## Feature design

**Data model sketch**:
No new entities and no migration. The count reads the existing `alerts` table: `COUNT(*) WHERE state = 'open'`. `Alert.state` is already `open | acknowledged`; nothing about alert lifecycle changes.

**State transitions** (if applicable):
No new state machine. Session status (`unknown | anonymous | enrolling | active | bootstrapError`) is unchanged; the 403 refresh only invalidates the `authMe` query and lets the existing session derivation re-run.

**API surface**:

| Endpoint              | Method | Key inputs | Key outputs              | Auth           | Key errors |
| --------------------- | ------ | ---------- | ------------------------ | -------------- | ---------- |
| /v1/alerts/open-count | GET    | none       | `{ open_count: number }` | admin, auditor | 401, 403   |
| /v1/auth/me           | GET    | none       | UserProfile              | session        | 401        |
| /v1/auth/logout       | POST   | none       | 204                      | session        | 401        |

**Value sourcing** (every value each action produces, computes, or displays names where it comes from):

| Action                | Value produced / displayed                       | Source                                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bell badge            | open alert count                                 | `GET /v1/alerts/open-count` → `open_count`, capped at `99+` for display                                                                                                                                                                                                                                          |
| Bell visibility       | show or hide bell                                | `can(profile.role, 'alerts.read')` from the `/v1/auth/me` profile                                                                                                                                                                                                                                                |
| Nav items             | which links render                               | `can(profile.role, item.capability)` per `NAV_ITEMS` entry                                                                                                                                                                                                                                                       |
| Top bar identity      | display name, role badge, clearance badge        | `/v1/auth/me` → `display_name` (fallback `username` when null), `role`, `clearance` (clearance badge only when `role === 'user'`)                                                                                                                                                                                |
| Theme toggle state    | current theme                                    | `localStorage` key `aegisos-theme` via `src/infrastructure/theme.ts`, default `dark`                                                                                                                                                                                                                             |
| Bell poll interval    | 60 seconds                                       | named constant in the alerts query module                                                                                                                                                                                                                                                                        |
| Landing route         | post auth destination                            | `landingPathFor(profile.role)` in `src/domain/gating.ts`                                                                                                                                                                                                                                                         |
| Session expired toast | message text                                     | `strings['error.sessionExpired']`                                                                                                                                                                                                                                                                                |
| Route guard decision  | allow or redirect                                | path to capability map (new, covering every `NAV_ITEMS` path: `/search` → `vault.search`, `/shared` → `vault.shared`, `/folders*` → `folders.manage`, `/users*` → `users.manage`, `/audit*` → `audit.read`, `/alerts` → `alerts.read`, `/profile` → `profile.read`) checked with `can(profile.role, capability)` |
| 403 refresh flag      | whether `/me` was already refetched this session | module state in `src/infrastructure/session.ts`, cleared by `bumpSessionEpoch` and by `acceptProfile` on login                                                                                                                                                                                                   |

**Key invariants**:

- The bell and its polling exist only for profiles holding `alerts.read`; the `user` role never calls `/v1/alerts/open-count`.
- The open count endpoint performs no `audit.append`; only the feed list keeps its `alert.list` audit entry.
- At most one `/v1/auth/me` refetch is triggered by unpredicted 403s per session epoch; the flag lives in `src/infrastructure/session.ts`, is checked before firing, set after firing, and is cleared by `bumpSessionEpoch` (sign out, session expiry) and by `acceptProfile` (fresh login).
- `mfa_enrollment_required` 403s keep their existing behavior and never consume the once per session refresh.
- Client side guards are UX only; the backend remains the enforcement point for every route.

**Security model**:
`GET /v1/alerts/open-count` uses the same `require_role("alert.list", UserRole.ADMIN, UserRole.AUDITOR)` gate as the feed, returns only a count (no alert content), and is subject to the MFA enrollment gate like every other non exempt `/v1` route (unenrolled sessions get the standard `mfa_enrollment_required` denial). The frontend hides the bell and nav items by capability and treats `RequireRole` as presentation; every API call is still authorized server side. No new secrets, env vars, or stored tokens.

**Configuration required**:

- None on the frontend. On project beta, add `("GET", "/v1/alerts/open-count"): "alert.list"` to the `GATE_ACTIONS` map in `app/api/deps.py`. This only names the audit action used if the MFA enrollment gate denies the call; it does not exempt the route (exemption is controlled solely by `ENROLLMENT_EXEMPT_PATHS`, which the count route is not added to).

**Critical test scenarios** (each maps to an acceptance criterion in ## Requirements):

- Happy path: admin signs in, bell shows the live open count, clicking it opens `/alerts`; nav shows Users, Audit log hidden, Alerts and Profile shown, verifies **AC-1**, **AC-2**, **AC-8**, **AC-9**
- Role change: an admin is demoted mid session, the next 403 triggers one `/me` refetch, nav drops Users and the bell disappears, verifies **AC-6**, **AC-11**
- Failure case: two unpredicted 403s in one session produce exactly one `/me` refetch; after sign out and sign in the flag is armed again, verifies **AC-6**
- Auth/permission: `user` role calling `/v1/alerts/open-count` gets 403 and the client never renders the bell; anonymous gets 401, verifies **AC-7**, **AC-8**
- Direct URL: `user` navigates to `/users`, is redirected to `/vault`; `auditor` navigating to `/vault` lands on `/audit`, verifies **AC-10**

## Build plan

Ordered for Tracer Bullet: the backend count endpoint lands first so the bell has a real source, then the shell surfaces, then the session edge cases. Sliced as one feature; the backend commit lives in project beta.

1. Backend (project beta): add `GET /v1/alerts/open-count` returning `{ open_count }` via a `COUNT(*) WHERE state = 'open'` service function, gated by `require_role("alert.list", ADMIN, AUDITOR)`, no audit append, plus the `GATE_ACTIONS` entry and backend tests, satisfies **AC-7** — done
2. Frontend API layer: add the alerts count query (query key, fetch function, types) in `src/infrastructure/api/` and `queryKeys`, satisfies **AC-8** — done
3. `AlertsBell` component in the shell header: `useQuery` with `refetchInterval: 60_000` (named constant), `refetchIntervalInBackground: false`, `refetchOnWindowFocus: true`, `enabled` gated on `alerts.read`; badge capped at `99+`; click navigates to `/alerts`; accessible name carries the count; silent on fetch error, satisfies **AC-1**, **AC-8**, **AC-9** — done
4. User menu in `AppShell`: replace the standalone logout `Button` with a menu containing Profile (`/profile`) and Logout (`useSignOut`), keyboard accessible per AC-1, satisfies **AC-1** — done
5. `RequireRole` guard plus a path prefix to capability map covering every `NAV_ITEMS` path, wrapped around the `AppShell` wildcard child in `createAppRouter` (the wildcard already renders `PlaceholderPage` for `/users`, `/audit`, `/alerts`, etc., so no new routes are needed); mismatch redirects to `landingPathFor(profile.role)` and re-evaluates on profile change; `/vault` stays outside `AppShell` and unguarded, satisfies **AC-10**, **AC-11** — done
6. Unpredicted 403 handling: extend `dispatchApiError` so a non enrollment 403 calls a `refreshSession` dep once per session epoch; implement the flag in `src/infrastructure/session.ts`, cleared by `bumpSessionEpoch` and `acceptProfile`; wire the dep in `createApp`, satisfies **AC-6** — done
7. Tests across guards, shell, errors, and the new query — done; then `/check verify` live pass, satisfies **AC-1** through **AC-11**

## Consequences

**Positive**:

- The bell count is exact and cheap; the audit chain stays clean because polling writes nothing
- Direct URLs can no longer bypass the role model inside the shell
- Mid session privilege changes self heal through the bounded `/me` refresh instead of requiring a manual reload

**Negative / tradeoffs**:

- The feature spans two repositories; the backend endpoint must deploy before the bell shows real data (the client degrades to no badge on fetch error)
- The once per session 403 flag adds session state that must reset on every teardown path; a missed reset would suppress a needed refresh
- `RequireRole` duplicates capability knowledge in a path map that must be kept in sync with `NAV_ITEMS` and future routes

**Neutral**:

- The count endpoint deliberately deviates from the audit everything convention; this is recorded here and in the backend change so a later audit does not flag it as a gap
- The user menu replaces a working logout button, a small UX regression risk if the menu is less discoverable
- Officers land on `/vault`, which is still the standalone prototype outside `AppShell`; they get the full frame (nav, bell is hidden anyway for `user`, user menu) only once the real vault screen adopts the shell

## Follow-up

- [ ] Backend change lands in project beta (`app/api/alerts.py`, `app/services/alerts.py`, `app/schemas/alerts.py`, `app/api/deps.py`); coordinate deploy order with the frontend release
- [ ] When the `/alerts` feed screen is built (feature 16 area), reuse the same open count query key so badge and feed stay consistent
- [ ] The real vault screen (replacing the `VaultDesktop` prototype at `/vault`) must adopt `AppShell` so officers get the top bar and nav; tracked as part of the vault feature, not this spec
- [ ] Consider whether `RequireRole`'s path map should be generated from `NAV_ITEMS` to remove the duplication noted in Consequences
