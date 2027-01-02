# Scope: AegisOS Vault Frontend

The web frontend for the classified document vault: three roles (officer, admin, auditor) over the `/v1` API, governed by `frontend-product-spec.md` (what) and `frontend-integration-guide.md` (mechanics). Deny by default, no secrets in the browser, every screen a projection of backend policy.

**Build approach:** Tracer Bullet (each slice runs end to end through UI, API client, and error handling before the next starts).
**Workflow:** GA (`/check verify`, `/test`, fresh model `/check review`, `/document` after `/develop`).

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

## At a glance

| #   | Feature                              | Phase      | Status      |
| --- | ------------------------------------ | ---------- | ----------- |
| 1   | Coding standards & tooling           | Foundation | done        |
| 2   | Design system & UI foundation        | Foundation | done        |
| 3   | API client, session & error handling | Foundation | done        |
| 4   | Sign in, MFA challenge & logout      | Slice 1    | done        |
| 5   | MFA enrollment gate                  | Slice 1    | done        |
| 6   | App shell & session handling         | Slice 1    | done        |
| 7   | Vault browse                         | Slice 2    | done        |
| 8   | Document detail & actions            | Slice 2    | in-progress |
| 9   | Download & step up                   | Slice 2    | planned     |
| 10  | Upload & new version                 | Slice 2    | planned     |
| 11  | Version history & restore            | Slice 3    | planned     |
| 12  | Folders                              | Slice 3    | planned     |
| 13  | Shares & shared with me              | Slice 3    | planned     |
| 14  | Search                               | Slice 4    | planned     |
| 15  | User administration                  | Slice 5    | planned     |
| 16  | Alerts feed & acknowledge            | Slice 5    | planned     |
| 17  | Audit log browser                    | Slice 6    | planned     |
| 18  | Audit export & chain verify          | Slice 6    | planned     |
| 19  | Hardening pass                       | Slice 7    | planned     |

## Epics

- [Foundation](foundation.md): tooling, design system, API client. 3 of 3 done.
- [Auth](auth.md): sign in, MFA, app shell, session rules. 3 of 3 done.
- [Vault](vault.md): officer browse, detail, downloads, upload, versions, folders, shares, search. 1 of 8 done.
- [Admin](admin.md): user administration and alerts. 0 of 2 done.
- [Auditor](auditor.md): audit log, export, chain verify. 0 of 2 done.
- [Hardening](hardening.md): accessibility, responsive, performance, demo walkthrough. 0 of 1 done.

## Deferred

Out of scope for this pass, kept so the plan stays honest.

- **Trash bin**: no soft delete exists in the backend; `DELETE` is permanent. Needs a backend feature first.
- **Real time notifications**: alerts poll every 60 s; no WebSocket or SSE.
- **Self service password change**: no endpoint; admins reset passwords.
- **Office format preview**: only PDF, images, text, and Markdown preview inline; everything else downloads.
- **Bulk operations**: no multi select upload, bulk delete, or bulk share.
- **Comments, tags, metadata editing**: not supported by the backend.
- **Mobile app or offline mode**: desktop first, usable down to 1280 px.
- **Admin creation of admins**: CLI only.
- **Backend policy changes**: classification rules, audit format, and endpoints stay as they are.
- **Folder and access basis filters in Vault/Search**: `GET /v1/vault` ignores `access`, `folder_id`, `sort`, and `q` params (verified 2026-12-31); spec 0007 ships classification and owner filters only. Needs a backend param or a documented client strategy.
- **Return to attempted URL after login**: login always lands on the role route; deferred per spec 0004.

## Legend

**The decision box.** Every feature carries exactly one box whose label ends with `(spec)`. `Design it (spec)` means run `/architect` first; coding standards and tooling starts with `/audit` instead. Every other box is an execution box.

**Feature lifecycle**: `planned` (one decision box) → `in-progress` (`/architect` fills in build milestones, `/develop` ticks them) → `done` (you decide). Status lives in the table and beside each heading.

- **needs a decision** = run `/architect <feature>` first; otherwise straight to `/develop`.
- **Pointer line** (`spec <n> · code in <path>`): added by `/architect` and `/develop` as they land.
- **Workflow** GA = after `/develop`: `/check verify`, `/test`, fresh model `/check review`, `/document`.
