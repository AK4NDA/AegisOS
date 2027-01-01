# Verify: document detail & actions · spec 0008 · updated 2026-12-31

_Steps derived from spec 0008 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [ ] Sign in as an officer, open one of your own documents → page shows the access banner "Your document", the classification badge, title, and description when present → AC-1, AC-2, AC-4
- [ ] The metadata grid shows owner `You`, access, folder name or `Unfiled`, created and updated timestamps, and a VERSIONS row with count, current version number, size, and mime type → AC-3
- [ ] Sign in as a different officer and open a document shared with you or readable at your clearance → banner reads `Shared with you by <owner>` or `Readable at your clearance (LVL <n>)`, and no action buttons render at all → AC-4, AC-5
- [ ] As the owner, the action bar shows Download, New version, Move folder, and Delete → AC-6
- [ ] Click Download → the file saves named from the document title with an extension derived from the current version's mime type (for example `title.pdf`) → AC-7
- [ ] Download a SECRET or TOP SECRET document you own → an inline notice says step up verification is required and no file downloads → AC-7
- [ ] Click New version → the dialog opens with title and description pre-populated; pick a PDF, submit → "New version uploaded." shows and the VERSIONS row count increments → AC-8
- [ ] In the same dialog, pick a disallowed file type or a file over 25 MB → an inline field error shows and no request fires; clear the title field and submit → the request omits title so existing values persist → AC-8
- [ ] Click Move folder → the picker defaults to the current folder (or `Unfiled`); move to another folder → the FOLDER row updates; move back to `Unfiled` → it shows `Unfiled` again → AC-9
- [ ] Click Delete → a confirmation dialog titled for permanent deletion states the action cannot be undone and is audit logged; confirm → the page navigates back to `/vault` and the document is gone from the list → AC-10
- [ ] Reload `/vault/<id>` directly with no router state → the page still resolves the document; visit `/vault/<bogus id>` → the identical "Document not found" state appears → AC-1
- [ ] Return to `/vault` after any mutation → the browse list reflects the change (new version bumps updated timestamp, moved document shows the new folder, deleted document is absent) → AC-11
- [ ] The page shows no rename or description edit, no content preview, and no share management controls → AC-12

## Value sourcing

- [ ] Owner cell flips `You` vs `owner_username` on the `is_owner` flag → AC-3
- [ ] Folder name joins through `GET /v1/folders`; null or unknown `folder_id` shows `Unfiled` → AC-3, AC-9
- [ ] Clearance banner level equals `useSession().profile.clearance` → AC-4
- [ ] Download filename keeps an existing extension and appends the mime derived one only when missing; falls back to `document-{id}` when nothing can be derived → AC-7
- [ ] Version info degrades to `No versions`, `Unknown size`, or `Unknown type` on empty values instead of breaking the layout → AC-3

## Commands

- [ ] `pnpm vitest run src/routes/vault.test.tsx src/infrastructure/api/vault.test.ts` → all pass → all ACs
- [ ] `pnpm typecheck` → clean → all ACs
- [ ] `pnpm lint` → clean → all ACs

## Acceptance-criteria coverage

- AC-1 … steps 1, 11 · AC-2 … step 1 · AC-3 … steps 2, 3 + value sourcing · AC-4 … steps 1, 3 + clearance sourcing · AC-5 … step 3 · AC-6 … step 4 · AC-7 … steps 5, 6 + filename sourcing · AC-8 … steps 7, 8 · AC-9 … step 9 · AC-10 … step 10 · AC-11 … step 12 · AC-12 … step 13
