# Scope: Vault

The officer experience, the heart of the product. Browse everything readable, open a document, download with step up when needed, upload and version, organize into folders, share, and search. Every slice honors deny by default: nothing above clearance is hinted at.

## Features

### 7. Vault browse · done

`/vault`: every document the officer may read, with classification, owner, access basis, folder, and updated columns; filters and paging reflected in the URL.
**Done when:** the list matches the backend readable set exactly; Own / Shared / Clearance badges render; filters compose in the query string; paging shows the real total; empty, loading, and error states render.

- [x] Design it (spec): `/architect vault browse`
- spec [0007](../specs/0007-vault-browse/index.md) · code in `src/routes/vault.tsx`, `src/routes/vault-browse.ts`, `src/infrastructure/api/vault.ts`, `src/presentation/guards.tsx`
- [x] Build it: `/develop vault browse`
  - [x] Data layer: `VaultRow`/`VaultBrowseState` types, `GET /v1/vault` + `GET /v1/folders` clients, query keys (AC-1)
  - [x] Browse view on real data: rows, inspector real fields only, folder name join, skeleton/error/empty states (AC-1, AC-6, AC-8)
  - [x] Filter bar + footer pager driven by URL state: classification, owner, page, size (AC-3, AC-4, AC-5)
  - [x] Chrome cleanup + routing: drop fake dropdown and trash icon, static clearance label, `/vault/:id` placeholder, `RequireRole` + `ROUTE_CAPABILITIES` entry (AC-7, AC-9, AC-10)
- [x] Verify it: `/check verify vault browse`
- [x] Test it: `/test vault browse`
- [x] Review it (fresh model): `/check review vault browse`
- [x] Document it: `/document vault browse`

### 8. Document detail & actions · in-progress

`/vault/:id`: metadata header, access basis banner, owner actions (download, new version, move folder, delete with confirmation), non-owner read only view, and the generic not found state.
**Done when:** owner sees all actions and non-owner sees read only; delete requires explicit confirmation; forbidden and missing documents render identically; no rename or description edit is offered.

- [x] Design it (spec): `/architect document detail & actions`
- spec [0008](../specs/0008-document-detail-actions/index.md) · code in `src/routes/vault-document.tsx`, `src/infrastructure/api/vault.ts`
- [x] Build it: `/develop document detail & actions`
  - [x] Data layer: document API functions (versions list, content download, create version, move, delete), query keys, shared validation constants (AC-1, AC-3, AC-8)
  - [x] Read view: stacked detail card with access banner, header, metadata grid, version info, loading and not found states (AC-1 through AC-5)
  - [x] Owner actions: Download with step up notice, New version dialog, Move folder picker (AC-6 through AC-9)
  - [x] Delete confirmation, post action navigation, query invalidation, stale document handling (AC-10 through AC-12)
- [ ] Verify it: `/check verify document detail & actions`
- [ ] Test it: `/test document detail & actions`
- [ ] Review it (fresh model): `/check review document detail & actions`
- [ ] Document it: `/document document detail & actions`

### 9. Download & step up · needs a decision

The shared download helper plus the step-up modal: one in-memory grant covers Secret and Top Secret downloads until expiry, concurrent downloads share one prompt, and lower classifications never prompt.
**Done when:** AC-T1 through AC-T5 hold: one prompt then silent reuse, per-version gating, expiry re-prompts, Confidential never prompts, cancel leaves no partial state.

- [ ] Design it (spec): `/architect download & step up`

### 10. Upload & new version · needs a decision

`/upload` and the inline new version form: file picker, title, description, optional folder, client side size and type pre-checks, read-only classification line, multipart only.
**Done when:** a 30 MB file and a bad extension are rejected before send; server 413/415 render inline; the new document lands in Vault stamped at the uploader's clearance; new version supersedes with optional overrides.

- [ ] Design it (spec): `/architect upload & new version`

### 11. Version history & restore · needs a decision

The versions table on document detail: per-version classification, size, MIME, uploader, date, current badge, per-version download, and owner restore that appends a new version.
**Done when:** only versions at or below the reader's clearance appear with no visible gaps; restore confirms, appends, and updates the list; the current version offers no restore.

- [ ] Design it (spec): `/architect version history & restore`

### 12. Folders · needs a decision

`/folders` and `/folders/:id`: flat folder list with counts, create with classification and helper copy, rename, delete only when empty, contents paging, and the above-clearance locked state.
**Done when:** duplicate names error inline; delete on a non-empty folder shows the move documents first message; filing happens from document detail or upload, never as a new version.

- [ ] Design it (spec): `/architect folders`

### 13. Shares & shared with me · needs a decision

The owner share panel (grant via debounced user lookup, idempotent grant, revoke with confirm) and `/shared`, the read only list of documents others shared with the officer.
**Done when:** lookup finds active user accounts only; self-share, disabled, and admin/auditor grants show backend messages; revoke takes effect immediately; `/shared` rows open the non-owner detail view.

- [ ] Design it (spec): `/architect shares & shared with me`

### 14. Search · needs a decision

`/search`: debounced full text search over extracted document text, Vault row reuse without folder or access basis columns, paging, rate limit backoff, and the image content tooltip.
**Done when:** AC-S1 through AC-S3 hold: hidden documents never appear or leak, shared documents above clearance are found, paging matches Vault; empty and 429 states render.

- [ ] Design it (spec): `/architect search`
