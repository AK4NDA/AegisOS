# Scope: AegisOS Document Vault

AegisOS is a classified document sharing platform for government and defense operations teams and enterprise compliance officers. Users sign in with clearance based auth, browse clearance tiered folders and documents, and download files behind TOTP step up for SECRET and above. The backend `/v1` API already exists; this scope covers the officer facing web frontend built against it.

**Build approach:** Tracer Bullet (prove the whole pipe end to end before thickening any segment; each slice is a real working path through auth, API, and UI).
**Workflow:** GA (after `/develop`: `/check verify`, `/test`, fresh model `/check review`, then `/document`).

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| A | Backend API `/v1` | Existing | existing |
| 1 | Stack & architecture | Foundation | done |
| 2 | Coding standards & tooling | Foundation | done |
| 3 | API client & data contract | Foundation | planned |
| 4 | Design system & UI foundation | Foundation | planned |
| 5 | Sign in & vault shell | Slice 1 | planned |
| 6 | Secure download & step up | Slice 2 | planned |
| 7 | Folders | Slice 3 | planned |
| 8 | Upload | Slice 4 | planned |
| 9 | Search & classification browse | Slice 5 | planned |
| 10 | Shares | Slice 6 | planned |
| 11 | Versions & restore | Slice 7 | planned |
| 12 | Account & MFA enrollment | Slice 8 | planned |
| 13 | Mobile layout & appearance | Slice 9 | planned |

## Existing

### A. Backend API `/v1` · existing
Pre-existing API this frontend builds against: session auth with optional MFA, 5 level clearance, folders, vault browse and search, document versions, shares, step up grants for SECRET+ downloads, admin user management, alerts, and auditor audit log. Contract documented in `frontend-integration-guide.md`.

## Foundations

### 1. Stack & architecture · done
Pick the frontend stack and scaffold a runnable project so every later slice builds on real structure.
**Done when:** the stack is recorded in a spec and the empty scaffold boots locally and passes build.
- [x] Decide the stack (spec): `/architect stack & architecture`
- [x] Scaffold from the decision: `/develop stack & architecture`
Spec [0001](../specs/0001-aegisos-frontend-stack/index.md) · code in `frontend/`

### 2. Coding standards & tooling · done
Capture conventions from the real scaffolded project, then install lint, format, and pre commit enforcement.
**Done when:** root `AGENTS.md` reflects the real stack, and lint/format/pre commit run clean.
- [x] Capture conventions + tooling choices: `/audit`
- [x] Install the tooling: `/develop tooling`
- [x] Check it runs clean: `/test`

code in `frontend/` (biome, vitest, playwright configs), `AGENTS.md`, `.github/workflows/ci.yml`

### 3. API client & data contract · needs a decision
Turn the `/v1` contract into typed models and one client layer that every screen uses: session cookie handling, error envelope (`detail`), 403 `insufficient_clearance` vs `step_up_required`, and deny by default 404s.
**Done when:** typed request/response models cover the endpoints the slices use, and one shared client handles auth, errors, and step up grants.
- [ ] Design it (spec): `/architect api client & data contract`

### 4. Design system & UI foundation · needs a decision
Implement the AegisOS Tactical Obsidian design system in code: dark and light themes, type scale (Space Grotesk, Commissioner, Space Mono), color tokens, spacing grid, and base components (buttons, badges, cards, inputs, modals, inspector panes).
**Done when:** `design.md` maps the design system doc to tokens and components, both dark and light themes render, and base components handle focus and keyboard.
- [ ] Design it (spec): `/architect design system & ui foundation`

## Slice 1: Sign in & vault shell

### 5. Sign in & vault shell · needs a decision
The walking skeleton and core loop: real login (with MFA verify when enrolled), logout, the OS workspace layout (top bar, folder tree, document grid, inspector), and browsing the readable vault plus opening a document's metadata. Nothing else yet.
**Done when:** a user can sign in, see every document they may read, open one to view title, description, classification, owner, and version list, and sign out; unauthorized and locked states render correctly.
- [ ] Design it (spec): `/architect sign in & vault shell`

## Slice 2: Secure download & step up

### 6. Secure download & step up · needs a decision
Download file bytes for documents below SECRET, and the full TOTP step up dance for SECRET and TOP SECRET: challenge, code prompt, grant token cached in memory, `X-Step-Up-Grant` header, expiry and lockout handling.
**Done when:** a user can download any readable document; SECRET+ downloads prompt for a fresh TOTP code, reuse a live grant across files, and handle bad codes, expiry, and 429 lockout.
- [ ] Design it (spec): `/architect secure download & step up`

## Slice 3: Folders

### 7. Folders · needs a decision
Personal folder management inside the tree: list, create, rename, delete, navigate into a folder to see its documents, move documents between folders, and the locked state when a folder's classification exceeds the user's clearance.
**Done when:** a user can create, rename, delete, and file documents into folders; folders above their clearance show the locked state and the real 403 `insufficient_clearance` response drives it.
- [ ] Design it (spec): `/architect folders`

## Slice 4: Upload

### 8. Upload · needs a decision
Upload a file into the vault or a chosen folder via multipart upload, with client side checks for the 25 MB cap and MIME allowlist before the server enforces them.
**Done when:** a user can pick a file, set title and description, choose a destination folder, upload, and see the new document appear; oversize and bad type uploads show inline errors.
- [ ] Design it (spec): `/architect upload`

## Slice 5: Search & classification browse

### 9. Search & classification browse · needs a decision
Full text search over extracted document content from the top bar, plus a by classification browse view grouped by the five clearance levels.
**Done when:** a user can search by keyword and see matching documents, and can browse the readable vault filtered by classification level; empty queries are never sent.
- [ ] Design it (spec): `/architect search & classification browse`

## Slice 6: Shares

### 10. Shares · needs a decision
See documents shared with you, and manage shares on documents you own: share with a user found by username, list current shares, revoke.
**Done when:** a user can view "Shared With Me", share an owned document with another user by username, and revoke a share; shares above the recipient's clearance are handled per the API policy.
- [ ] Design it (spec): `/architect shares`

## Slice 7: Versions & restore

### 11. Versions & restore · needs a decision
Document version history in the inspector: list versions with size, type, author, and timestamp, download a prior version (step up gated at SECRET+), and restore a prior version as current.
**Done when:** a user can see a document's version history, download any version, and restore a prior version; the restored version becomes current.
- [ ] Design it (spec): `/architect versions & restore`

## Slice 8: Account & MFA enrollment

### 12. Account & MFA enrollment · needs a decision
My Account surface: profile and clearance display, MFA enrollment flow (QR, manual secret, confirm code) for users with `mfa_enrolled: false`, and the enrollment gate that routes unenrolled users before they can use the vault.
**Done when:** a logged in user can view their profile, enroll MFA end to end, and an unenrolled user is routed to enrollment instead of the vault.
- [ ] Design it (spec): `/architect account & mfa enrollment`

## Slice 9: Mobile layout & appearance

### 13. Mobile layout & appearance · needs a decision
Responsive layout for the workspace on small screens per the mobile designs, plus the dark and light theme switcher wired to the design system tokens.
**Done when:** the vault, folder tree, document grid, and inspector remain usable on mobile widths, and the user can toggle between dark and light themes with the choice persisting.
- [ ] Design it (spec): `/architect mobile layout & appearance`

## Deferred

Out of scope for this pass, kept so the plan stays honest. Each needs backend work or a later decision before it can be built.

- **Trash bin**: soft delete, restore, purge. No trash exists in the API; `DELETE` is permanent. Biggest gap.
- **Create document from text**: upload is file multipart only; the typed body modal has no endpoint.
- **Inline preview, watermark, redaction markers**: content is always attachment bytes; no preview or marking endpoints for officers.
- **Per document audit feed**: audit data is auditor and admin only today.
- **Classification picker on upload**: classification is pinned to uploader clearance by policy; show it read only.
- **Clearance selector in top bar**: clearance is a server side attribute, never user selectable.
- **Folder authorization codes**: folders gate by clearance only; the unlock code concept does not exist.
- **Admin user management**: `/v1/users` surfaces exist in the API and designs but are out of this pass.
- **Auditor alerts & audit log**: separate surfaces, out of this pass.

## Legend

**The decision box.** Every feature carries exactly one, the sub-task whose label ends with `(spec)`. Its wording varies (`Design it (spec)` normally, `Decide the stack (spec)` on Stack & architecture), so skills locate it by that `(spec)` suffix, never by an exact label. Every other box is an execution box and `/architect` never ticks one.

**Feature lifecycle**: the scope updates as a feature moves; each row is what it shows and who sets it:

| State | Set by | The feature shows |
|---|---|---|
| `planned` · needs a decision | `/scope` | one box: `Design it (spec): /architect <feature>` |
| `in-progress` (designed) | **`/architect` at spec capture** | `Design it` ticked; spec linked; `Build it: /develop <feature>` + **2 to 5 milestones**; the tier's closing boxes (`Verify it` Alpha+, `Test it` Beta+, `Review it` + `Document it` GA); any surfaced follow-up enrolled |
| `in-progress` (building) | `/develop` | milestone sub-boxes tick one by one; code pointer filled |
| `in-progress` (verified) | `/check verify` | `Build it` + milestones ticked; `Verify it` ticked |
| `done` | **you, when you decide it is** (any skill sets it when you say so); `/sync` reconciles | boxes you ran ticked, skipped ones marked skipped; the tier's last stage (`Prototype` → after `/develop`; `Alpha` → after `/check verify`; `Beta`/`GA` → after `/test`) is the suggested point to call it done; `/sync` captures conventions |

- **Next step** = the first unticked box (always a command or a tracked milestone).
- **needs a decision** = run `/architect` first; otherwise straight to `/develop` (or `/audit` for standards & tooling). The tag drops once the spec is captured.
- **Atomic build tasks live in the spec's `## Build plan`, not here**: the scope carries only the milestone rollup.
- **Status** `planned` → `in-progress` → `done`, plus `existing` (pre-workflow) and `dropped` (de-scoped, kept for history).
- **Approach tag** beside a heading (e.g. `· Facade`) overrides the project default for that feature; no tag = inherits it.
- **Workflow tier tag** beside a heading (e.g. `· GA`, `· Prototype`) sets that one feature's rigor above or below the project default; no tag inherits the default. It decides the feature's check boxes and each skill's next suggestion.
- **Workflow** (header line) is the project default, what runs after `/develop`: **Prototype** = nothing (trust develop's own build time self check); **Alpha** = `/check verify`; **Beta** = `/check verify` then `/test`; **GA** = adds a fresh model `/check review` then `/document`. A feature built on an unratified decision (an `Assumed` spec) stays flagged, but that never blocks `done`.
- **Pointer line** (`spec <n> · code in <path>`): the spec link added by `/architect`, the code path by `/develop`.
