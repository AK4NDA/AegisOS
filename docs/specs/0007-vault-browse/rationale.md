# 0007 · Vault browse: rationale

Decision record for spec 0007. Build spec lives in [index.md](index.md).

## Context

Slice 2 of the tracer bullet starts here. Auth, the app shell, and the API client are done; the officer's core loop begins with seeing what they can read. The `/vault` route already renders the Stitch OS desktop prototype with mock seed data and a "Vault Browse" view explicitly badged `UNION · PENDING BACKEND`; this spec is what that badge was waiting for.

The backend contract is fixed and was verified live on 2026-12-31: `GET /v1/vault` returns `{documents, total, limit, offset}` where each row carries `id`, `title`, `description`, `owner_id`, `owner_username`, `classification` (1 to 5), `is_owner`, `access` (`own`, `shared`, `clearance`), `folder_id`, `created_at`, `updated_at`. It honors `classification` and `owner` params; `owner` is a case insensitive exact username match. `access`, `folder_id`, `sort`, and `q` params are ignored by the backend today, so folder and access basis filtering cannot be server side yet. Rows carry `folder_id` but no folder name; `GET /v1/folders` supplies names. Vault rows have no size, hash, mime, or version count, so the prototype inspector's mock fields have no source.

Product spec section 5.5 defines the list semantics (every readable document, access basis badges, URL reflected filters, server paging, deny by default with no hints of hidden documents). The build approach is Tracer Bullet: this slice runs end to end through the real endpoint, the query layer, URL state, and error handling before document detail or upload build on it.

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
