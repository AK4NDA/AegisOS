# 0008 rationale: document detail and actions

## Context

Spec 0007 shipped `/vault/:id` as a placeholder card that renders only real fields and resolves its row through `findVaultRow` when router state is absent. Feature 8 in `docs/scope/vault.md` makes it the real detail surface: metadata header, access basis banner, owner actions (download, new version, move folder, delete with confirmation), a read only view for non owners, and the generic not found state.

The forces shaping the design:

- The backend already exposes every needed endpoint: `GET /v1/documents/{id}`, `GET /v1/documents/{id}/versions`, `GET /v1/documents/{id}/content`, `POST /v1/documents/{id}/versions`, `PATCH /v1/documents/{id}` for folder moves, and `DELETE /v1/documents/{id}` (permanent, 204). All mutations are policy checked and audited server side.
- `DocumentMeta` is minimal: it lacks `owner_username`, `access`, and `is_owner`, which the detail page needs for the owner display, access badge, and action gating. `findVaultRow` already solves this by paging `GET /v1/vault`, at the cost of scanning pages.
- There is no preview endpoint (content is always attachment bytes) and no trash (delete is permanent), both documented gaps in `frontend-integration-guide.md`.
- SECRET and TOP SECRET content downloads require a step up TOTP grant, which is feature 9's scope. The detail page must not pretend that flow exists.
- Feature 10 owns the upload modal and feature 12 owns folder management, so this spec keeps its file validation and folder picker minimal and local.

## Options considered

### Option 1: Full detail page with all three owner actions now

Build the complete read view plus download, new version, move folder, and delete on the existing `/vault/:id` route, deferring only the step up dance to feature 9.

**Pros**:

- Delivers the whole owner management loop in one slice; later features only add polish and adjacent surfaces.
- Every endpoint used already exists and is audited; no backend work required.
- `findVaultRow` keeps display fields consistent with the browse view.

**Cons**:

- `findVaultRow` paging makes detail loads proportional to vault size.
- Duplicates file validation constants that feature 10 will also need.
- SECRET+ downloads show a notice instead of working until feature 9.

### Option 2: Read only detail page, defer all actions

Ship the header, banner, metadata, and version info now; land download and mutations across features 9 through 12.

**Pros**:

- Smaller slice, faster to verify.
- Actions arrive together with the flows that own them (step up with download, upload modal with new version).

**Cons**:

- Leaves the owner with no way to act on a document they can already see in browse, which is the point of the detail page.
- The action bar, dialogs, and invalidation logic would be designed twice.
- Scope row explicitly lists the actions for this feature.

### Option 3: Pull step up forward and ship complete downloads

Include the full step up grant flow (TOTP challenge, grant caching, `X-Step-Up-Grant` header) in this feature so Download works at every classification.

**Pros**:

- Download is fully functional on day one, no notice state.
- Feature 9 shrinks to verification.

**Cons**:

- Drags a security sensitive flow (grant storage, session epoch clearing, replay rules) into a feature about document management, mixing two risk profiles in one review.
- Step up has its own edge cases (shared TOTP replay counter with login, grant expiry) that deserve a dedicated spec and verify pass.
- The scope deliberately splits download and step up into features 8 and 9.

## Rationale

Option 1 matches the scope row and the tracer bullet approach: one thin but complete slice through read and write paths, with each later feature thickening one action rather than inventing the page structure. The `findVaultRow` lookup is the honest cost of `DocumentMeta` lacking display fields, and it is already proven in feature 7; a backend enrichment is recorded as follow up rather than blocking this slice. Deferring step up (rejecting Option 3) keeps the TOTP grant flow isolated where the scope put it, and the inline `step_up_required` notice keeps the UI honest in the gap. Option 2 was rejected because a detail page an owner cannot act from is half the feature.

An independent cross check pass ran before confirmation and its load bearing findings were folded into the acceptance criteria: download filename extension derivation, independent versions query loading, pre-populated optional version fields, move folder default selection, full error mapping including 401/422/429/500, empty version fallbacks, explicit router state id mismatch handling, versions query invalidation, named validation constants, transport failure versus not found distinction, post mutation `DocumentMeta` display strategy, and the session clearance source for the banner.
