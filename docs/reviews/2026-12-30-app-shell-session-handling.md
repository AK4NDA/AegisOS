# Review, feat/sign-in-mfa-challenge-logout (app shell & session handling, spec 0006), 2026-12-30

**Reviewed by**: SWE-2, same model as author — degraded cross-model guarantee (no contrasting model available in this environment)
**Scope**: frontend diff `69449a4..4db5e6b` (`src/` only; docs excluded) plus backend endpoint commit `352659c` in project-beta (`app/api/alerts.py`, `app/services/alerts.py`, `app/schemas/alerts.py`, `app/api/deps.py`, `tests/test_alerts.py`)
**Verdict**: Approve with nits

## Summary

Feature 6 lands the app shell contract: the alerts bell polls a new unaudited `GET /v1/alerts/open-count` every 60 s only while visible, the standalone logout button becomes a user menu, `RequireRole` guards every mapped path under the `AppShell` wildcard, and any non-enrollment 403 spends a single per-epoch `/me` refetch. The implementation matches spec 0006 closely, the live verify pass exercised every AC including the demotion flow, and the new tests pin the subtle parts (once-per-epoch wiring, flag rearm, reactive guard redirect, nav update on role change). No blockers or majors.

## Minor

### 🟡 The single 403 refresh is spent on routine policy denials, not just "unpredicted" ones, `src/infrastructure/api/errors.ts:70-76`

**Problem**: `dispatchApiError` calls `refreshSession()` for every 403 whose detail is not `mfa_enrollment_required`, including expected policy denials such as `insufficient_clearance` on a document read or a folder denial. The spec defines "unpredicted" exactly this way, so this is conformant, but an officer browsing above-clearance documents will burn the one-shot on a denial that was never a session problem; a genuine role-change 403 later in the same epoch then produces no `/me` refetch.

**Why it matters**: Bounded (once per epoch, rearmed on login/profile accept) and the server stays authoritative, so impact is a missed client-side nav update in a narrow window, not a security hole. Still, the naming ("unpredicted") oversells what the code distinguishes.

**Suggested fix**: Optional — restrict the refresh to 403s that look like capability/role mismatches rather than resource-level denials, or accept and document the broader trigger. No change required to ship.

### 🟡 `capabilityForPath` is exported from a component file, `src/presentation/guards.tsx:64-88`

**Problem**: The path-to-capability map and `RequireRole` live in `guards.tsx`, which also exports components; oxlint flags fast-refresh (`only-export-components`), same class as the pre-existing warnings in `app.tsx`/`theme.tsx`.

**Why it matters**: Cosmetic tooling noise only; the constant itself is correct and well pinned by tests including the `/usersx` boundary case.

**Suggested fix**: Move `ROUTE_CAPABILITIES`/`capabilityForPath` to `src/domain/gating.ts` (or a small `route-capabilities.ts`) in a later tidy pass.

### 🟡 Empty-string `display_name` renders a blank identity, `src/routes/shell.tsx:42`

**Problem**: `profile.display_name ?? profile.username` falls back only on `null`/`undefined`; a `""` display name would render an empty header label and an unnamed menu trigger (`aria-label` becomes `""` → `undefined` fallback only when nullish, and `""` is not nullish so `aria-label=""`).

**Why it matters**: Backend `display_name` is `str | None` with `max_length=200` and no min, so `""` is storable via admin create/patch paths that accept it. Edge case, low likelihood.

**Suggested fix**: `profile.display_name?.trim() ? profile.display_name : profile.username`, or enforce non-empty at the schema.

## Nits

- ⚪ `src/routes/shell.tsx:26` — the `Vault` nav item links to `/vault`, which sits outside `AppShell`; clicking it drops the shell chrome entirely. Pre-existing prototype boundary, spec-acknowledged (AC-10), noted so it isn't "fixed" accidentally later.
- ⚪ `src/domain/gating.ts` — `vault.browse` is a nav capability with no `capabilityForPath` entry; correct today because `/vault` is unguarded, but the asymmetry is worth a comment if `/vault` ever moves inside the shell.
- ⚪ `src/presentation/alerts-bell.tsx:36-40` — the accessible name caps at "Alerts, 99 open" for counts above 99 while the badge shows `99+`; consistent, just noting the label and badge diverge intentionally.
- ⚪ `docs/specs/0006-app-shell-session-handling/verify.md` — four display/edge branches remain unit-test-only (`99+` cap, zero-count badge, second-403 suppression, arrow-key detail); disclosed in the file, consistent with the feature 5 precedent.

## Strengths

- The 403-once flag has correct lifecycle coverage at every reset path: `bumpSessionEpoch` (session clear), `acceptProfile` (login/enroll), and the `markForbiddenRefreshUsed`-then-check ordering in `createApp` makes the check-and-set atomic in single-threaded JS — no double-fire race.
- `RequireRole` composition is right for every session state: active+profile gets the capability check, everything else delegates to `RequireAuth`, so anonymous/enrolling/bootstrap-error behavior is inherited rather than reimplemented.
- `capabilityForPath` prefix matching is boundary-safe (`/usersx` does not match `/users`) and the full `NAV_ITEMS` map is pinned by tests.
- Backend endpoint is minimal and correct: thin route, `COUNT(*) WHERE state='open'`, same `require_role("alert.list")` gate as the feed, deliberately no `audit.append` (documented in the docstring and proven live: audit row count unchanged), route declared before `/{alert_id}` paths so no shadowing.
- Tests trace the ACs including the hard ones: live-demotion redirect (`RequireRole` + `/me` invalidate), nav/bell removal on role change, once-per-epoch wiring through the real `createApp` deps, and username fallback.

## Test coverage

Strong for the AC list: bell count/cap/zero/error/hidden-role, guard allow/redirect/unmapped/demotion, path-map edges, flag lifecycle, dispatch 403 routing, shell nav per role, menu Profile/Logout, display-name fallback, and role-change UI update. Gaps are the disclosed verify.md items (polling cadence and hidden-tab behavior are runtime/library semantics, proven live instead). Suite executed during `/test`: 167/167 green.
