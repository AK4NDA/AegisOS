# Verify: vault browse · spec 0007 · updated 2026-12-31

_Steps derived from spec 0007 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [x] Sign in as an officer → land on `/vault` → Vault Browse is the default view and rows come from `GET /v1/vault` → AC-1
- [x] Each row shows title, classification badge, owner (`You` when `is_owner`), access badge, folder name or `Unfiled`, `updated_at` → AC-1, AC-6
- [x] A `Shared` row shows the badge plus tooltip "Shared with you by <owner_username>; readable regardless of your clearance." → AC-2
- [x] Pick a classification and type an owner → URL gains `classification`/`owner`, API receives them; unknown owner → empty page not error; Clear filters restores the full set → AC-3
- [x] Change page size (25/50/100) and page Prev/Next → footer reads `Showing X–Y of Z` per `offset + 1` to `min(offset + limit, total)`; a page past the end shows an empty list with the real total → AC-4
- [x] Reload, Back, Forward restore view/filters/page/size; hand edit the URL to malformed values → defaults (view=browse, page 1, size 50, filters unset) → AC-5
- [x] Select a row → inspector shows only real fields (no hash, size, mime, versions, preview, redaction); Open → `/vault/:id` card inside the role shell; bogus or inaccessible id → same not found state → AC-6, AC-7
- [ ] Vault call fails → inline banner + Retry recovers; folders call fails → rows still render `Unfiled`; zero matches → "No documents match." + Clear filters; empty vault → "Your vault is empty. Upload your first document." → AC-8
- [x] VIEWING AS CLEARANCE dropdown and Trash Bin icon are gone; the static clearance label matches the session profile; top search filters titles on the loaded page only → AC-9
- [x] Admin and auditor sessions hitting `/vault` or `/vault/:id` redirect to their landing route; My Documents, Shared With Me, and Trash views issue no API calls → AC-10

## Value sourcing

- [x] Owner cell flips `You` vs username on the `is_owner` flag → AC-1
- [x] Folder join: filed `folder_id` shows the folder name, null or unknown `folder_id` shows `Unfiled` → AC-6
- [ ] Range text at total 0 (`Showing 0–0 of 0`), mid range, and beyond end → AC-4
- [x] URL round trip for each of view, classification, owner, page, size → AC-5
- [x] Static clearance label equals `useSession().profile.clearance` → AC-9

## Commands

- [x] `pnpm vitest run src/routes/vault.test.tsx src/routes/vault-browse.test.ts src/presentation/guards.test.tsx` → all pass → all ACs
- [x] `pnpm typecheck` → clean → all ACs

## Acceptance-criteria coverage

- AC-1 … steps 1, 2 + owner cell sourcing · AC-2 … step 3 · AC-3 … step 4 · AC-4 … step 5 + range sourcing · AC-5 … step 6 + URL sourcing · AC-6 … steps 2, 7 + folder sourcing · AC-7 … step 7 · AC-8 … step 8 · AC-9 … step 9 + clearance sourcing · AC-10 … step 10

### Verify notes (2026-12-31 run)

- Step 8 partially verified live: vault failure banner + Retry recovery proven by patching `window.fetch` (banner "The vault list could not be loaded." + Retry → 27 rows restored); "No documents match." + Clear filters proven with `owner=nosuchuser999`. Still owed live: folders call failure → `Unfiled` rows, and the true empty vault state (every account reads the seeded class-1 docs, so `total` is never 0; both covered by MSW tests in `vault.test.tsx`).
- Range sourcing: mid range (`Showing 1–25 of 30`, `Showing 26–30 of 30`) and beyond end (`Showing 51–30 of 30`) observed; `Showing 0–0 of 0` needs an empty readable set, unreachable on current data.
- Bug found and fixed during verify: page past end showed "Your vault is empty" (checked page row count instead of `total`); fixed in `d4d2518`.
- Layout note: below ~600px viewport the explorer window's `1fr_340px` split collapses and row badges render under the inspector aside.
