# Verify: vault browse · spec 0007 · updated 2026-12-31

_Steps derived from spec 0007 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [ ] Sign in as an officer → land on `/vault` → Vault Browse is the default view and rows come from `GET /v1/vault` → AC-1
- [ ] Each row shows title, classification badge, owner (`You` when `is_owner`), access badge, folder name or `Unfiled`, `updated_at` → AC-1, AC-6
- [ ] A `Shared` row shows the badge plus tooltip "Shared with you by <owner_username>; readable regardless of your clearance." → AC-2
- [ ] Pick a classification and type an owner → URL gains `classification`/`owner`, API receives them; unknown owner → empty page not error; Clear filters restores the full set → AC-3
- [ ] Change page size (25/50/100) and page Prev/Next → footer reads `Showing X–Y of Z` per `offset + 1` to `min(offset + limit, total)`; a page past the end shows an empty list with the real total → AC-4
- [ ] Reload, Back, Forward restore view/filters/page/size; hand edit the URL to malformed values → defaults (view=browse, page 1, size 50, filters unset) → AC-5
- [ ] Select a row → inspector shows only real fields (no hash, size, mime, versions, preview, redaction); Open → `/vault/:id` card inside the role shell; bogus or inaccessible id → same not found state → AC-6, AC-7
- [ ] Vault call fails → inline banner + Retry recovers; folders call fails → rows still render `Unfiled`; zero matches → "No documents match." + Clear filters; empty vault → "Your vault is empty. Upload your first document." → AC-8
- [ ] VIEWING AS CLEARANCE dropdown and Trash Bin icon are gone; the static clearance label matches the session profile; top search filters titles on the loaded page only → AC-9
- [ ] Admin and auditor sessions hitting `/vault` or `/vault/:id` redirect to their landing route; My Documents, Shared With Me, and Trash views issue no API calls → AC-10

## Value sourcing

- [ ] Owner cell flips `You` vs username on the `is_owner` flag → AC-1
- [ ] Folder join: filed `folder_id` shows the folder name, null or unknown `folder_id` shows `Unfiled` → AC-6
- [ ] Range text at total 0 (`Showing 0–0 of 0`), mid range, and beyond end → AC-4
- [ ] URL round trip for each of view, classification, owner, page, size → AC-5
- [ ] Static clearance label equals `useSession().profile.clearance` → AC-9

## Commands

- [ ] `pnpm vitest run src/routes/vault.test.tsx src/routes/vault-browse.test.ts src/presentation/guards.test.tsx` → all pass → all ACs
- [ ] `pnpm typecheck` → clean → all ACs

## Acceptance-criteria coverage

- AC-1 … steps 1, 2 + owner cell sourcing · AC-2 … step 3 · AC-3 … step 4 · AC-4 … step 5 + range sourcing · AC-5 … step 6 + URL sourcing · AC-6 … steps 2, 7 + folder sourcing · AC-7 … step 7 · AC-8 … step 8 · AC-9 … step 9 + clearance sourcing · AC-10 … step 10
