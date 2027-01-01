# 0008. Document detail and actions

**Date**: 2027-01-01
**Status**: Proposed

## Summary

This spec turns the `/vault/:id` placeholder card into the real document detail page. An officer sees the document header, an access basis banner, real metadata including version info, and, only when they own the document, actions to download, upload a new version, move it between folders, and permanently delete it. Non owners get a read only view and missing or unreadable documents render the same not found state. The step up download dance stays with feature 9, so SECRET and TOP SECRET downloads show an inline notice for now.

## Requirements

**User stories**:

- As an officer, I want a document detail page that shows everything the API knows about a document so that I can inspect it without downloading.
- As an owner, I want to download, replace content with a new version, file the document into a folder, and delete it permanently so that I can manage my documents.
- As a non owner, I want a read only view so that I can read shared or clearance documents without being offered actions I cannot perform.

**Acceptance criteria** (the contract, each criterion is IDed and independently checkable):

- **AC-1**: `/vault/:id` resolves the document from router state when present and the state id matches the route param (a mismatched `state.doc.id` is ignored entirely), otherwise by paging `GET /v1/vault` via `findVaultRow`; a skeleton shows while resolving, a transport failure shows an inline error with retry (distinct from not found), and missing or unreadable ids render the identical "Document not found" state.
- **AC-2**: The header shows the classification badge, title, and description when present.
- **AC-3**: A metadata grid shows owner (`You` when `is_owner`, else `owner_username`), access badge, folder name or `Unfiled`, `created_at`, `updated_at`, and version info: total version count, current version number, size, and mime type sourced from `GET /v1/documents/{id}/versions`. The card renders as soon as the row resolves; only the version info block skeletons while the versions query loads, and empty values degrade to `No versions`, `Unknown size`, or `Unknown type` rather than breaking the layout.
- **AC-4**: An access basis banner states the relationship: own documents say they are yours, shared documents name the owner (`Shared with you by <owner_username>`), clearance documents say they are readable at your clearance level, with the level taken from `session.profile.clearance`.
- **AC-5**: When `is_owner` is false the page renders no action buttons at all (read only view).
- **AC-6**: When `is_owner` is true the page shows Download, New version, Move folder, and Delete actions.
- **AC-7**: Download fetches `GET /v1/documents/{id}/content` and saves the bytes as a file named from the document title with an extension derived from the current version's `mime_type` (for example `.pdf` for `application/pdf`), falling back to `document-{id}` when no extension can be derived; on a 403 with `step_up_required` detail the page shows an inline notice that step up verification is required, and other failures show an inline error.
- **AC-8**: New version offers a file picker plus optional title and description fields pre-populated from the document (left blank they are not sent, so existing values persist), validates the file client side against the shared MIME allowlist and 25 MB cap before submitting `POST /v1/documents/{id}/versions` as multipart, enforces title max 300 and description max 2000 characters, maps 401 to the global session handler, 422 to field errors, 429 to an inline error honoring `retry_after_seconds`, 413/415/403/network/500 failures to inline errors, and on success refreshes the version info and confirms.
- **AC-9**: Move folder offers a picker defaulting to the document's current folder (or `Unfiled` when `folder_id` is null or absent from the folders list), containing `Unfiled` (sends `folder_id: null`) plus every folder from `GET /v1/folders`, submits `PATCH /v1/documents/{id}` with the chosen `folder_id`, maps failures to inline errors per AC-8, and on success updates the displayed folder.
- **AC-10**: Delete requires an explicit confirmation dialog titled for permanent deletion whose body states the action cannot be undone and is recorded in the audit log; on success the user navigates back to `/vault`, and failures show inline errors.
- **AC-11**: Any action that returns 404, or any state where the document can no longer be resolved, flips the page to the same "Document not found" state; successful mutations invalidate the vault row, versions, browse, and folders queries.
- **AC-12**: The page offers no rename or description only edit action, no content preview, and no share management UI.

## Decision

**Chosen option**: Option 1: Full detail page with all three owner actions, read only for non owners, step up deferred to feature 9.

Build the real `/vault/:id` page inside the existing app shell route: resolve the row through `findVaultRow` (keeps `owner_username`, `access`, `is_owner` that `DocumentMeta` lacks), compose a single stacked card with banner, header, metadata, version info, and an owner action bar, and wire the four actions to the existing document endpoints. The step up grant flow, version history UI, upload modal reuse, folder management, and share management all remain with their own features.

**Implementation skills**: `tanstack-query` (`thongdn-it/react-agent-skills`, `.agents/skills/tanstack-query/`) · `vitest` (`thongdn-it/react-agent-skills`, `.agents/skills/vitest/`) · `msw` (`thongdn-it/react-agent-skills`, `.agents/skills/msw/`)

## Feature design

**Data model sketch**:
No new entities and no schema changes. The page reads existing shapes only:

| Shape           | Source                                                       | Fields used                                                                                                           |
| --------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `VaultRow`      | `GET /v1/vault` via `findVaultRow` or router state           | id, title, description, owner_id, owner_username, classification, is_owner, access, folder_id, created_at, updated_at |
| `DocumentMeta`  | `GET /v1/documents/{id}`, PATCH and POST /versions responses | id, title, description, owner_id, folder_id, classification, created_at, updated_at                                   |
| `VersionMeta`   | `GET /v1/documents/{id}/versions`                            | version_number, size_bytes, mime_type, created_by, created_at, is_current                                             |
| `FolderSummary` | `GET /v1/folders`                                            | id, name                                                                                                              |

**API surface**:

| Endpoint                    | Method | Key inputs                                  | Key outputs             | Auth           | Key errors                           |
| --------------------------- | ------ | ------------------------------------------- | ----------------------- | -------------- | ------------------------------------ |
| /v1/vault (paged)           | GET    | limit, offset                               | VaultPage with VaultRow | session        | 401                                  |
| /v1/documents/{id}/versions | GET    | none                                        | VersionListResponse     | session        | 403, 404                             |
| /v1/documents/{id}/content  | GET    | none                                        | file bytes (attachment) | session        | 403 step_up_required at SECRET+, 404 |
| /v1/documents/{id}/versions | POST   | multipart file, optional title, description | DocumentMeta (201)      | session, owner | 400, 413, 415, 403                   |
| /v1/documents/{id}          | PATCH  | folder_id uuid or null                      | DocumentMeta            | session, owner | 403, 404, 422                        |
| /v1/documents/{id}          | DELETE | none                                        | 204                     | session, owner | 403, 404                             |
| /v1/folders                 | GET    | none                                        | FolderList              | session        | 401                                  |

**Value sourcing** (every value each action produces, computes, or displays names where it comes from):

| Action                  | Value produced / displayed                                               | Source                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Page load               | title, description, classification, owner, access, folder_id, timestamps | VaultRow via router state or `findVaultRow`                                                                                                  |
| Owner display           | `You` vs username                                                        | VaultRow `is_owner`, `owner_username`                                                                                                        |
| Access badge and banner | own / shared / clearance wording                                         | VaultRow `access`, `owner_username`                                                                                                          |
| Folder name             | folder display name or `Unfiled`                                         | folders query join on VaultRow `folder_id`                                                                                                   |
| Version info            | count, current version number, size, mime                                | `GET /versions`: `versions.length`, entry with `is_current`                                                                                  |
| Clearance banner level  | user clearance number                                                    | `session.profile.clearance`                                                                                                                  |
| Download filename       | saved filename and extension                                             | base = VaultRow `title`; extension derived from current `VersionMeta.mime_type`; fallback `document-{id}`                                    |
| Step up detection       | inline notice vs error                                                   | ApiError status 403 with detail reason `step_up_required`                                                                                    |
| Post mutation display   | title, description, folder_id, timestamps                                | mutation response `DocumentMeta` applied over the row; VaultRow only fields (`owner_username`, `access`, `is_owner`) stay from the row query |
| Validation constants    | MIME allowlist, 25 MB cap, title 300, description 2000                   | shared constants in the API layer per `frontend-integration-guide.md`                                                                        |
| New version             | updated title/description/version info                                   | POST /versions response `DocumentMeta`; refresh via versions query invalidation                                                              |
| Move folder             | updated folder display                                                   | PATCH response `DocumentMeta.folder_id`; folder name via folders query                                                                       |
| Delete                  | navigation target                                                        | fixed `/vault`                                                                                                                               |

**Key invariants**:

- Action affordances render only when `is_owner` is true; the server still enforces ownership on every mutation (deny by default).
- Missing and forbidden documents render the identical not found state; the page never reveals whether an id exists but is unreadable.
- The download uses cookie credentials and keeps bytes in memory only; nothing is written to web storage.
- Classification badges always carry a text label; color is never the only signal.
- No content preview is rendered; bytes are only fetched on explicit Download.

**Security model**:
Only the `user` role reaches `/vault/:id` (existing `RequireRole` plus `vault.browse` capability; admin and auditor redirect). Mutations additionally require `is_owner` on the resolved row, enforced client side for affordances and server side by policy. All document actions are audited server side. Step up gated content downloads are out of scope until feature 9; the page surfaces the `step_up_required` signal honestly rather than pretending the download worked. No compliance scope beyond the existing classified document handling.

**Configuration required**:

- none

**Critical test scenarios** (each maps to an acceptance criterion in ## Requirements):

- Happy path: owner opens a document, sees header/banner/metadata/version info, uploads a new version, moves it to a folder, deletes it and lands back on `/vault`, verifies **AC-2** through **AC-10**
- Failure case: SECRET document download returns 403 `step_up_required` and shows the inline notice; a 413 upload shows the size error, verifies **AC-7**, **AC-8**
- Auth/permission: shared or clearance document (`is_owner` false) renders zero action buttons; bogus id and action 404 both render not found, verifies **AC-1**, **AC-5**, **AC-11**

## Build plan

1. Data layer: add `listDocumentVersions`, `downloadDocumentContent` (blob), `createDocumentVersion` (FormData), `moveDocument` (PATCH), `deleteDocument` to `src/infrastructure/api/vault.ts` (or a sibling `documents.ts` if cleaner), plus query keys and the shared MIME/size validation constants, satisfies **AC-1**, **AC-3** — done
2. Read view: rebuild `VaultDocumentPage` as the stacked card (access banner, header, metadata grid, version info, loading skeleton, not found), satisfies **AC-1** through **AC-5** — done
3. Owner action bar and Download with the step up notice path, satisfies **AC-6**, **AC-7** — done
4. New version dialog (file picker, optional title/description, client validation) and Move folder picker, satisfies **AC-8**, **AC-9** — done
5. Delete confirmation dialog, post action navigation, query invalidation, and stale document handling, satisfies **AC-10**, **AC-11**, **AC-12** — done
6. Test coverage across the page plus `verify.md` steps for `/check verify`, satisfies all ACs — tests done, verify steps pending

## Consequences

**Positive**:

- The placeholder card becomes the real detail surface, completing the core officer loop of browse then inspect then act.
- Reuses `findVaultRow`, so owner, access, and folder fields stay consistent with the browse view and no backend change is needed.
- Owner mutations land on endpoints that already exist and are already audited server side.

**Negative / tradeoffs**:

- `findVaultRow` pages through `GET /v1/vault`, so detail loads are O(pages) for large vaults; acceptable now, worth revisiting if vaults grow.
- Two document shapes coexist (`VaultRow` for display fields, `DocumentMeta` for mutation responses); a backend enrichment of `DocumentMeta` would let feature 8+ drop the paging lookup later.
- SECRET and above downloads show a notice instead of working until feature 9 ships the step up grant flow.
- Client side file validation duplicates the server allowlist; drift is possible and the server remains the enforcer.

**Neutral**:

- Version history UI, restore, share management, folder CRUD, and the upload modal remain with features 10 through 13.
- The mock My Documents, Shared, and Trash views are untouched.

## Follow-up

- [ ] Feature 9 replaces the step up notice with the real grant flow on this page's Download action
- [ ] Consider a backend change so `DocumentMeta` carries `owner_username`, `access`, and `is_owner`, removing the need for `findVaultRow`
- [ ] Feature 10 should extract the MIME allowlist and 25 MB constants this spec introduces for reuse by the upload modal

## Rationale

Reasoning and options: see [rationale.md](rationale.md)
