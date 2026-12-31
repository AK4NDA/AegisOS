# 0007. Wire Vault browse to the readable documents API

**Date**: 2026-12-31
**Status**: In Progress

## Summary

The Vault Browse view on the `/vault` desktop becomes real: it lists every document the officer may read from `GET /v1/vault`, with server side filters and paging whose state lives in the URL. The other desktop views (My Documents, Shared With Me, Trash) stay prototype mock until their own slices. Clicking Open on a document lands on a plain read only `/vault/:id` placeholder card until feature 8 builds the real detail screen.

## Context

Slice 2 of the tracer bullet starts here. Auth, the app shell, and the API client are done; the officer's core loop begins with seeing what they can read. The `/vault` route already renders the Stitch OS desktop prototype with mock seed data and a "Vault Browse" view explicitly badged `UNION · PENDING BACKEND`; this spec is what that badge was waiting for.

The backend contract is fixed and was verified live on 2026-12-31: `GET /v1/vault` returns `{documents, total, limit, offset}` where each row carries `id`, `title`, `description`, `owner_id`, `owner_username`, `classification` (1 to 5), `is_owner`, `access` (`own`, `shared`, `clearance`), `folder_id`, `created_at`, `updated_at`. It honors `classification` and `owner` params; `owner` is a case insensitive exact username match. `access`, `folder_id`, `sort`, and `q` params are ignored by the backend today, so folder and access basis filtering cannot be server side yet. Rows carry `folder_id` but no folder name; `GET /v1/folders` supplies names. Vault rows have no size, hash, mime, or version count, so the prototype inspector's mock fields have no source.

Product spec section 5.5 defines the list semantics (every readable document, access basis badges, URL reflected filters, server paging, deny by default with no hints of hidden documents). The build approach is Tracer Bullet: this slice runs end to end through the real endpoint, the query layer, URL state, and error handling before document detail or upload build on it.

## Requirements

**User stories**:

- As an officer, I want the Vault Browse view to list every document I may read so I can find what I can access.
- As an officer, I want to filter by classification and owner and page through results so a large vault stays usable.
- As an officer, I want the view, filters, and page in the URL so I can bookmark, share, and use back and forward.
- As an officer, I want selecting a document to show its real metadata and an Open action to a detail page.

**Acceptance criteria** (the contract):

- **AC-1**: The Vault Browse view renders rows exclusively from `GET /v1/vault`: own documents, other users' documents at or below the officer's clearance, and shared documents regardless of clearance. Each row shows title, classification badge (label and color from `src/lib/classification.ts`, the shared classification map), owner username (`You` when `is_owner`), access basis badge, folder name (`Unfiled` when `folder_id` is null), and `updated_at`. No document the officer cannot read appears, and no count or affordance hints at hidden documents.
- **AC-2**: The access basis badge renders `Own`, `Shared`, or `Clearance` matching the backend `access` value; `Shared` appears only when the share admits the read, and shared rows show an info tooltip reading "Shared with you by <owner_username>; readable regardless of your clearance."
- **AC-3**: The classification filter (levels 1 to 5 or Any) and owner filter (exact username text) compose into `classification` and `owner` query params; an unknown owner produces an empty page, not an error; clearing filters restores the full readable set.
- **AC-4**: Offset paging uses page sizes 25, 50, 100 (default 50) and a footer reading "Showing X–Y of Z" where X is `offset + 1`, Y is `min(offset + limit, total)`, and Z is the server `total` (`Showing 0–0 of 0` when the set is empty); requesting a page beyond the end renders an empty list with the real total still shown.
- **AC-5**: View, classification, owner, page, and page size are all reflected in the URL query string; reload, back, and forward restore them. Malformed values fall back to defaults: non integer or below 1 page → 1, page size outside {25, 50, 100} → 50, classification outside 1 to 5 → unset, empty or whitespace owner → unset, unknown view → `browse`; `/vault` opens on the Vault Browse view by default.
- **AC-6**: Selecting a document shows the inspector populated only from real fields (title, description, classification, owner, access basis, folder, created, updated); mock only fields (hash, size, mime type, version count, body preview, redaction segments) are removed; folder names come from a `GET /v1/folders` join by `folder_id`.
- **AC-7**: An Open action on the selected document navigates to `/vault/:id`, which renders a read only card with the vault row fields inside the role shell; an unknown or inaccessible id renders the same not found state (deny by default, no distinction between missing and forbidden).
- **AC-8**: The browse view renders skeleton rows while loading, an inline error banner with retry on failure, "No documents match." with a Clear filters button when filters produce zero rows, and "Your vault is empty. Upload your first document." when the unfiltered readable set is empty.
- **AC-9**: Prototype only chrome is removed from the desktop: the VIEWING AS CLEARANCE dropdown and the Trash Bin icon are gone; the top bar search box remains an instant client side title filter over the currently loaded page (no debounce, no minimum length), not the feature 14 search.
- **AC-10**: `/vault` and `/vault/:id` are wrapped in `RequireRole`, and `['/vault', 'vault.browse']` is added to `ROUTE_CAPABILITIES` in `src/presentation/guards.tsx` (the guard resolves capability by path prefix, so `/vault/:id` is covered automatically; without the map entry the guard renders children for any role); admin and auditor sessions cannot reach them; the `My Documents`, `Shared With Me`, and Trash views remain mock and issue no API calls in this slice.

## Options considered

### Option 1: Wire the existing OS desktop browse view (chosen)

Keep the Stitch desktop metaphor and replace only the Vault Browse view's data path with `GET /v1/vault`, adding a filter row and footer pager inside the explorer window.

**Pros**:

- Matches where officers already land after login; the prototype anticipated this exact wiring.
- Reuses the window, inspector, and selection model the design system already has.

**Cons**:

- The desktop metaphor constrains the spec 5.5 column layout; access basis and folder live in the inspector and row subtitles rather than a real table.
- Mock views beside real data risk confusion until their slices land.

### Option 2: New tabular list per spec 5.5

Build the spec's column table as the `/vault` screen and set the desktop prototype aside.

**Pros**:

- Matches the written spec literally; simplest mental model.

**Cons**:

- Discards the approved desktop UI officers already see; two vault surfaces would compete.
- The desktop icons (folders, classification, shared) already map onto planned features.

### Option 3: Desktop grid plus spec columns hybrid

Keep the desktop shell but render spec 5.5 columns inside the file grid area.

**Pros**:

- Closest to both artifacts at once.

**Cons**:

- Fights the desktop layout (icon grid is not a table); highest implementation cost for marginal gain.

## Decision

**Chosen option**: Option 1: Wire the existing OS desktop browse view.

Wire the Vault Browse view of the existing `/vault` desktop to `GET /v1/vault` with URL reflected server side filters and paging, a real fields only inspector, an Open action to a placeholder `/vault/:id`, and removal of the prototype only chrome.

**Implementation skills**: `tanstack-query` (`thongdn-it/react-agent-skills`, `.agents/skills/tanstack-query/`) · `react` (`thongdn-it/react-agent-skills`, `.agents/skills/react/`) · `feature-arch` (`thongdn-it/react-agent-skills`, `.agents/skills/feature-arch/`)

## Feature design

**Data model sketch**:
No persistence and no schema changes; this slice is client only. Two client shapes:

- `VaultRow` (DTO mirroring the API row): `id: string`, `title: string`, `description: string | null`, `owner_id: string`, `owner_username: string`, `classification: 1 | 2 | 3 | 4 | 5`, `is_owner: boolean`, `access: 'own' | 'shared' | 'clearance'`, `folder_id: string | null`, `created_at: string`, `updated_at: string`.
- `VaultBrowseState` (URL derived view state): `view: 'my' | 'shared' | 'browse' | 'trash'` (only `browse` is data backed), `classification: number | null`, `owner: string`, `page: number` (1 based), `size: 25 | 50 | 100`. Parsed from and serialized to the URL query string; malformed values fall back to `view=browse`, no classification, no owner, page 1, size 50.

**State transitions**:
View state is URL state, not component state: any filter, page, size, or view change rewrites the query string and the query key, which drives the fetch. Selection (`selectedId`) is component local and resets whenever view, classification, owner, page, or size changes (a new query identity); it does not reset on a background refetch of the same query.

**API surface**:

| Endpoint    | Method | Key inputs                                                                                             | Key outputs                                     | Auth                         | Key errors                                                                                 |
| ----------- | ------ | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------ |
| /v1/vault   | GET    | `classification` int 1 to 5 (opt), `owner` exact username (opt), `limit` int (opt), `offset` int (opt) | `{documents: VaultRow[], total, limit, offset}` | session cookie, officer role | 401 → login, 403 → `/me` refresh (global handler), others → inline banner                  |
| /v1/folders | GET    | none                                                                                                   | `{folders: [{id, name, classification, ...}]}`  | session cookie, officer role | same global handling; failure degrades folder names to `Unfiled` without breaking the list |

**Value sourcing**:

| Action                       | Value produced / displayed                                               | Source                                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| List rows                    | title, description, classification, owner, access, folder_id, timestamps | `GET /v1/vault` row fields                                                                                              |
| Owner cell                   | `You` vs username                                                        | `is_owner` flag; username from `owner_username`                                                                         |
| Folder name                  | folder label or `Unfiled`                                                | `GET /v1/folders` joined on `folder_id`; null `folder_id` → `Unfiled`                                                   |
| Access badge + tooltip owner | `Own`/`Shared`/`Clearance`, tooltip text                                 | row `access`; tooltip owner from `owner_username`                                                                       |
| Total and range              | `Showing X–Y of Z`                                                       | response `total`, `limit`, `offset`                                                                                     |
| Effective query              | classification, owner, limit, offset                                     | URL params via `VaultBrowseState`                                                                                       |
| Detail card fields           | same row fields as inspector                                             | vault row (placeholder; feature 8 may fetch `GET /v1/documents/{id}` later)                                             |
| Clearance ceiling display    | officer clearance                                                        | session profile (`useSession().profile.clearance`), already loaded; static label replacing the dropdown, no extra fetch |

**Key invariants**:

- The rendered set is always a subset of what `GET /v1/vault` returns; the UI never filters out rows client side by clearance and never adds documents the endpoint did not return.
- Only `classification` and `owner` go to the server as filters; `access`, `folder`, and free text never become query params (the backend ignores them).
- URL query string is the single source of truth for browse view state; component state never diverges from it.
- No tokens, secrets, or TOTP material touch web storage; session stays an HttpOnly cookie.
- Every vault read is audited server side; the UI issues exactly the calls it needs and suppresses nothing.

**Security model**:
Officer role only: `/vault` and `/vault/:id` sit behind `RequireRole` with the `vault.browse` capability, so admin and auditor sessions redirect silently per the deny by default rule. The backend independently enforces the readable set and audits every call; the UI's job is to render exactly what it is given and hint at nothing else. Classification badges reuse the shared label and color map so color is never the only signal (badge text always present). The `Shared` tooltip is the one place the UI explains above clearance reads, per spec 5.5.

**Configuration required**:

- None. No new env vars, secrets, or third party credentials.

**Critical test scenarios** (each maps to an acceptance criterion):

- Happy path: officer logs in, lands on `/vault` browse view, sees paged readable documents with badges, filters by classification and owner via URL, pages forward and back → verifies **AC-1** to **AC-5**
- Failure case: `GET /v1/vault` returns 500 → inline banner with retry, list recovers on retry; `GET /v1/folders` fails → list still renders with `Unfiled` folders → verifies **AC-6**, **AC-8**
- Auth/permission: admin session navigates to `/vault` or `/vault/:id` → redirected away; unknown document id → same not found state as a forbidden one → verifies **AC-7**, **AC-10**
- Edge: filter combination yields zero rows → "No documents match." with Clear filters; page beyond end → empty page with real total → verifies **AC-3**, **AC-4**, **AC-8**

## Build plan

Tracer Bullet ordering: the thinnest real path (list → select → inspector → open) lands first, then filters and paging thicken it.

1. Add `VaultRow`/`VaultBrowseState` types, `GET /v1/vault` and `GET /v1/folders` API functions, and query keys in `src/infrastructure/`, satisfies **AC-1**
2. Wire the Vault Browse view to the query with skeleton, error banner, and empty states; strip mock fields from the inspector and join folder names, satisfies **AC-1**, **AC-6**, **AC-8**
3. Add the explorer filter row (classification select, owner input) and footer pager (range, size select, prev/next) driven by `useSearchParams`, satisfies **AC-3**, **AC-4**, **AC-5**
4. Remove VIEWING AS CLEARANCE dropdown and Trash Bin icon; replace clearance display with a static profile label; keep top search as client title filter, satisfies **AC-9**
5. Add Open action and the `/vault/:id` placeholder card; add `['/vault', 'vault.browse']` to `ROUTE_CAPABILITIES` and wrap `/vault` and `/vault/:id` in `RequireRole`, satisfies **AC-7**, **AC-10**
6. Tests: query param parsing/serialization, row mapping, filter and paging URL round trip, empty/error states, role guard on both routes, inspector real fields only, satisfies all ACs

## Consequences

**Positive**:

- The officer's core loop becomes real end to end: login → enroll → browse readable documents against the live API.
- URL reflected state makes filtered views shareable and back forward safe for free.
- Closing the `/vault` role gap fixes a known review nit before detail and upload build on it.

**Negative / tradeoffs**:

- Folder and access basis filters from spec 5.5 cannot be server side yet; they are deferred, so the filter bar ships with only classification and owner.
- Mock data remains visible in My Documents, Shared With Me, and Trash until their slices, which is knowingly inconsistent UX for a short window.
- Client side title search over a paged server list only filters the current page; it is a view filter, not the feature 14 search, and the spec says so.

**Neutral**:

- `vault.tsx` grows a second data path beside the mock views; the file will need splitting (desktop chrome vs browse data) as later slices land.
- `GET /v1/folders` is fetched even when all rows are unfiled; it is cached by TanStack Query so the cost is one call per session realistically.

## Follow-up

- [ ] Folder and access basis filters need backend params on `GET /v1/vault` (or a documented client strategy) before spec 5.5 is fully honored; revisit when the folders or shares slices land.
- [ ] `GET /v1/vault` ignores `access`, `folder_id`, `sort`, and `q` params silently; if the backend later honors them, re check whether any should move server side.
- [ ] Feature 8 replaces the `/vault/:id` placeholder with the real detail screen (versions, shares, actions).
- [ ] Feature 14 replaces the top bar client title filter with `GET /v1/documents/search`.
