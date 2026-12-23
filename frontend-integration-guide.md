# Frontend Integration Guide

How to wire the AegisOS vault prototype (`code.html`) to the real `/v1` API.

The prototype is a standalone mock. Every screen renders hardcoded data and its "authorization code" modal accepts any 4+ character string; it never calls the backend. This guide maps each prototype concept to the real endpoints, flags where the prototype promises something the API does not do, and gives the auth and step up flows the UI must implement.

Base URL: `/v1` on the API origin. Interactive docs at `/docs` when the server runs in dev mode.

## 1. Prototype concept to API mapping

| Prototype element | Backend reality | Endpoint(s) |
| --- | --- | --- |
| Clearance level dropdown (top bar) | Not selectable. Clearance is a server side attribute returned by login and `/v1/auth/me`. Remove the picker. | `GET /v1/auth/me` |
| Authorization code modal on folders | Does not exist for folders. Folder classification only gates `GET /v1/folders/{id}/documents`; there is no per folder unlock code. | `GET /v1/folders/{id}/documents` |
| Authorization code modal on SECRET+ documents | Real, but it is a TOTP step up flow, not a static code. See section 3. | content endpoints + `POST /v1/auth/step-up/confirm` |
| Desktop folder icons | Personal folders from `GET /v1/folders`. Folders are flat, owner only, and carry a `classification` that gates their contents listing. | `GET /v1/folders`, `POST /v1/folders`, `PATCH /v1/folders/{id}`, `DELETE /v1/folders/{id}` |
| Folder contents grid | `GET /v1/folders/{id}/documents?limit&offset` returns `{documents, total, limit, offset}`. 403 with `insufficient_clearance` detail when the folder is above your clearance. | same |
| "Everything I can read" search/browse | `GET /v1/vault` returns every document you may read with `access` (`own`, `shared`, `clearance`), `is_owner`, and `owner_username`. Supports `?classification=`, `?owner=`, `limit`, `offset`. Best feed for the desktop/search surfaces. | `GET /v1/vault` |
| Top bar search | `GET /v1/documents/search?q=&limit=&offset` full text search over extracted content (PDF, DOCX, XLSX, PPTX, text). Rate limited. | `GET /v1/documents/search` |
| "Shared With Me" icon | `GET /v1/shares/mine` returns documents shared with you: `{id, title, description, classification, owner, shared_at}`. | `GET /v1/shares/mine` |
| "By Classification" icon | `GET /v1/vault?classification=N` filters the readable set. | `GET /v1/vault` |
| Inspector: owner, size, hash, preview, watermark, audit trail | `DocumentMeta` has no size, hash, mime, or content preview. `GET /v1/documents/{id}/versions` gives `size_bytes`, `mime_type`, `created_by`, timestamps per version. There is no watermark, redaction marker, or per document audit feed in the API. Audit data is auditor/admin only. | `GET /v1/documents/{id}`, `GET /v1/documents/{id}/versions` |
| Create Document modal (typed body) | No create-from-text endpoint. Upload is file multipart only. Either drop the modal or generate a `.txt` file client side and upload it. | `POST /v1/documents` |
| Classification picker on create/upload | Not accepted. Uploaded documents are pinned to the uploader's clearance (strict no write down). Show the effective level read only, or remove the picker. | `POST /v1/documents` |
| Upload modal | `POST /v1/documents` multipart: `file`, `title`, `description`, `folder_id` (optional). 25 MB cap, MIME allowlist (pdf, png, jpeg, gif, webp, txt, md, csv, docx, xlsx, pptx). 413 over size, 415 bad type. | `POST /v1/documents` |
| Move to Trash / Restore / Purge | **No trash exists.** `DELETE /v1/documents/{id}` is permanent (204). "Restore" in the API means restoring a prior version (`POST /v1/documents/{id}/versions/{n}/restore`), not undeleting. Do not ship the trash UI against this API; it needs a backend feature first. | `DELETE /v1/documents/{id}` |
| Edit document | No metadata edit endpoint. New content goes through `POST /v1/documents/{id}/versions` (multipart `file`, optional `title`, `description`). Move between folders via `PATCH /v1/documents/{id}` body `{"folder_id": "..." or null}`. | versions + PATCH |
| My Account | `GET /v1/auth/me` returns profile including `role`, `clearance`, `mfa_enrolled`. MFA enrollment endpoints live under `/v1/auth/mfa/enroll/*`. Password/MFA reset are admin actions under `/v1/users/{id}/...`. | auth + users |
| Admin user management | `GET/POST /v1/users`, `PATCH /v1/users/{id}`, disable/enable, session revoke, reset password, reset MFA. Admin role only; the officer UI should hide or gate these. | `/v1/users` |
| Alerts / audit verify | `GET /v1/alerts`, `POST /v1/alerts/{id}/acknowledge` (admin + auditor). `GET /v1/audit/entries`, `/v1/audit/export`, `POST /v1/audit/verify` (auditor). Separate surfaces from the officer vault. | `/v1/alerts`, `/v1/audit` |

## 2. Session auth

The API issues an opaque session token two ways:

- **Cookie (default for same origin SPAs):** `POST /v1/auth/login` and `POST /v1/auth/mfa/verify` set an `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie named by `SESSION_COOKIE_NAME` (default `session`). Send `credentials: "include"` on fetch calls.
- **Bearer token:** `Authorization: Bearer <token>` is also accepted (`app/api/deps.py` `extract_token`). Use this if the frontend is a separate origin; then set `CORS_ORIGINS` on the API to your dev/prod origins (credentials are allowed).

Login is a two step dance when MFA is enrolled:

```
POST /v1/auth/login          {"username": "...", "password": "..."}
  -> 200 UserProfile                              (no MFA, cookie set)
  -> 200 {"mfa_required": true, "pending_token": "...", "expires_in": N}

POST /v1/auth/mfa/verify     {"pending_token": "...", "code": "123456"}
  -> 200 UserProfile + session cookie
  -> 401 invalid credentials | 429 {"detail": {"reason": "locked", "retry_after_seconds": N}}
```

`UserProfile`: `{id, username, email, display_name, role, clearance, is_active, mfa_enrolled, created_at}`. `role` is `admin`, `user`, or `auditor`; the vault UI is for `user`. `clearance` is an integer 1 to 5: 1 UNCLASSIFIED, 2 RESTRICTED, 3 CONFIDENTIAL, 4 SECRET, 5 TOP SECRET.

MFA enrollment gate: a logged in user with `mfa_enrolled: false` is restricted to the enroll endpoints and `/v1/auth/me`, `/v1/auth/logout`. The UI should detect this from `GET /v1/auth/me` and route to enrollment:

```
POST /v1/auth/mfa/enroll/start     -> {secret, otpauth_uri, qr_svg}
POST /v1/auth/mfa/enroll/confirm   {"code": "123456"}  -> UserProfile
```

Render `qr_svg` directly (it is an SVG string) or build an otpauth URL from `otpauth_uri`. Show `secret` as a manual entry fallback.

Logout: `POST /v1/auth/logout` -> 204, clears the cookie. Then drop all client state including any cached step up grant.

## 3. Step up flow (required for SECRET and TOP SECRET downloads)

`GET /v1/documents/{id}/content` and `GET /v1/documents/{id}/versions/{n}/content` return file bytes for classifications below SECRET. At SECRET (4) and TOP SECRET (5) they demand fresh second factor proof:

```
GET /v1/documents/{id}/content
  -> 403 {"detail": {"reason": "step_up_required", "challenge_token": "...", "expires_in": N}}
```

The UI must implement this dance, ideally once in a shared download helper:

1. Attempt the download (with `X-Step-Up-Grant` header if a cached grant exists).
2. On 403 with `detail.reason === "step_up_required"`, open a TOTP prompt.
3. `POST /v1/auth/step-up/confirm` with `{"challenge_token": "...", "code": "123456"}` -> `{"grant_token": "...", "expires_in": N}` (default 300 seconds).
4. Retry the download with header `X-Step-Up-Grant: <grant_token>`.

Grant rules: one grant covers all SECRET+ downloads until `expires_in` lapses; it is reusable, not consumed per file. Cache it in memory keyed to the session and clear it on logout, 401, or expiry. A bad code returns 401; repeated failures share the account lockout and return 429 `{"detail": {"reason": "locked", "retry_after_seconds": N}}`.

Notes:

- FastAPI wraps errors in `detail`. The step up payload is `response.json().detail`, not the top level object.
- A TOTP code cannot be reused across login verify and step up confirm inside its validity window (shared replay counter). If a user logs in and immediately downloads a SECRET file with the same code, mint/expect the next code; in practice users will be past this, but tests hit it.
- Metadata reads (`GET /v1/documents/{id}`, version lists, vault browse, search) never require step up. Only the two byte returning routes do.

## 4. Screen by screen wiring

**Top bar**

- Breadcrumb: derive from the selected folder name (`/Root/<name>`).
- Search input: debounce, call `GET /v1/documents/search?q=`, render results as document cards. Empty/whitespace queries return 422; do not send them.
- User chip: `GET /v1/auth/me` on load; show `username` and `clearance` as a read only badge (map int to label, 5 levels).

**Desktop icons (left rail)**

- Folder icons: `GET /v1/folders`. Show a lock glyph when `folder.classification > me.clearance`; clicking it should still call `GET /v1/folders/{id}/documents` and render the 403 `insufficient_clearance` state as the locked banner, matching the prototype's intent but driven by the real check.
- Shared With Me: `GET /v1/shares/mine`.
- Classification: `GET /v1/vault?classification=N` grouped view, or a filter over vault results.
- Upload: opens the upload modal (section below).
- Trash Bin: **remove or hide** until a backend trash feature exists.
- My Account: profile + MFA enroll/status from `/v1/auth/me` and `/v1/auth/mfa/enroll/*`.

**Explorer window**

- Title bar: folder name; badge slot can show `document_count` from `FolderOut`.
- Toolbar "Create Document"/"Upload to Folder": see gaps below.
- Grid rows: `GET /v1/folders/{id}/documents` for folder view; `GET /v1/vault` for the all readable view; `GET /v1/documents?folder_id=` for own only. Unfiled docs: `folder_id=none`.
- Locked banner: render when the folder documents call returns 403 `insufficient_clearance`.

**Inspector (right pane)**

- Header: `GET /v1/documents/{id}` for title/description/classification/folder; owner name only available via `GET /v1/vault` (`owner_username`) since `DocumentMeta` carries `owner_id` only.
- Preview: there is no inline preview endpoint. Content is always `Content-Disposition: attachment` bytes. Options: trigger the download (step up flow applies), or fetch and render client side for text mime types. Pick one deliberately; the API does not stream previews.
- Versions: `GET /v1/documents/{id}/versions` for history UI; each row has `version_number`, `size_bytes`, `mime_type`, `created_by`, `created_at`, `is_current`. Download via the version content route (step up gated at SECRET+); restore via `POST .../versions/{n}/restore`.
- Audit trail / watermark / redaction: not available to officers. Hide these inspector sections or source them from a future endpoint.
- Footer: "Move to Trash" becomes "Delete" wired to `DELETE /v1/documents/{id}` behind a confirm dialog, labeled as permanent.

**Create / Upload modals**

- Upload modal maps cleanly: file input -> `POST /v1/documents` (multipart). Validate client side against the MIME allowlist and 25 MB cap for fast feedback; the server still enforces (413/415).
- `folder_id` select: populate from `GET /v1/folders`, mark folders above clearance as locked; the server will 403 on upload into a folder you cannot file into anyway (folder filing requires owning/reading the folder).
- Remove the classification select; the document inherits your clearance. Optionally display "will be classified <your clearance>" as static text.
- Create Document modal: either remove, or build a `.txt` Blob from the textarea and submit it through the same upload path (title from the name field, `text/plain` is allowed).

**Shares (new surface the prototype hints at)**

- Document share manager: `GET /v1/documents/{id}/shares`, `POST` with `{user_id}` (find users via `GET /v1/users/lookup?username=`), `DELETE /v1/documents/{id}/shares/{user_id}`.
- Note the policy: shares cannot grant access above your own clearance; the API audits and may deny.

## 5. Error handling contract

All errors are FastAPI shaped: `{"detail": ...}` where detail is a string or an object.

| Status | Meaning | UI action |
| --- | --- | --- |
| 401 | No/invalid/expired session, or bad MFA/step up code | Redirect to login; clear cached grant |
| 403 `insufficient_clearance` (folder/doc policy) | Policy denial | Render locked state; do not retry |
| 403 `step_up_required` | Sensitive download needs TOTP | Run section 3 flow |
| 403 enrollment gate | User must enroll MFA first | Route to enroll screen |
| 404 | Not found or not visible (deny by default hides existence) | Treat as "not found"; never reveal why |
| 409 | Folder name conflict | Inline form error |
| 413 / 415 | Upload too large / bad MIME | Inline form error before retry |
| 422 | Validation | Surface field errors |
| 429 | Rate limit or account lockout | Back off; show `retry_after_seconds` when present |

Remember the system is deny by default: a 404 on a document you cannot read is intentional indistinguishability, not a bug.

## 6. Gaps to resolve before or during the build

These prototype features have no backend today. Decide per item whether the UI ships without it or a backend feature gets scoped:

1. **Trash Bin**: no soft delete, retention, restore, or purge. `DELETE` is permanent. Biggest gap; candidate for a new scope feature.
2. **Create document from text**: upload is file only.
3. **Classification picker**: classification is pinned to uploader clearance by policy.
4. **Per document size/hash/preview in metadata**: `DocumentMeta` is minimal; size/mime live on versions.
5. **Watermark, redaction markers, per document audit feed**: auditor surfaces only today.
6. **Clearance selector**: clearance is admin managed, never user selectable.
7. **Folder authorization codes**: folders gate by clearance only; the unlock code concept does not exist.

Recommended order: auth + vault browse + folder contents + download with step up first (the core loop), then upload/edit/versions, then shares, then the gap items as backend features land.
