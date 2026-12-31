# Review, feat/vault-browse, 2026-12-31

**Reviewed by**: review subagent (author on Devin)
**Scope**: 14 files, branch vs merge-base `cf98d13`
**Verdict**: Changes requested

## Summary

The change wires the `/vault` desktop's Vault Browse view to `GET /v1/vault` with URL-reflected filters and paging, adds a folders join for names, a real-fields-only inspector, an Open action to a placeholder `/vault/:id` card, and closes the `/vault` role gap via `RequireRole` + `ROUTE_CAPABILITIES`. The implementation is faithful to spec 0007: parsing/serialization is defensive, the query layer is thin, mock views correctly issue no API calls, and test coverage is genuinely good (33 tests passing locally). The headline issue is that `/vault/:id` renders exclusively from React Router `location.state`, so a reload, bookmark, or new tab shows "Document not found" for a perfectly valid document.

## Major

### 🟠 `/vault/:id` loses the document on reload or direct navigation, `src/routes/vault.tsx:1932-1953`

**Problem**: `VaultDocumentPage` reads the row solely from `location.state.doc` (`const state = location.state as { doc?: VaultRow } | null`). History state survives in-session back/forward, but a page reload, a bookmarked/shared URL, or opening the link in a new tab produces `state = null` and renders "Document not found" even though the document exists and is readable.

**Why it matters**: This is a false deny-by-default signal on a valid resource — the same "not found" state the spec reserves for unknown _or inaccessible_ ids (AC-7). Users will hit this on the first refresh after clicking Open, and it undercuts the URL-as-source-of-truth model the rest of the slice is built on. Spec 0007 calls the card a placeholder pending feature 8's real fetch, but nothing in the spec blesses a detail page that 404s on reload; feature 8 is not guaranteed to land before users touch this.

**Suggested fix**: Either fetch the row by id (add a `GET /v1/documents/{id}` client now, or have feature 8 land first), or at minimum recover the row from the `vaultBrowse` query cache / a lightweight id lookup so reloads of a just-viewed document still render. If keeping `location.state` is deliberate for this slice, document the limitation in the spec's Consequences and verify notes so it isn't mistaken for intended behavior.

## Minor

### 🟡 Folders query fires on the not-found path, `src/routes/vault.tsx:1937`

**Problem**: `VaultDocumentPage` calls `useQuery({ queryKey: queryKeys.folders, queryFn: listFolders })` unconditionally, before knowing whether `doc` exists. A request to `/vault/bogus-id` — precisely the deny-by-default case — still issues an audited `GET /v1/folders` call.

**Why it matters**: Small, but it is an extra authenticated API call on a page that renders nothing, and it slightly contradicts the "issues exactly the calls it needs" invariant in the spec's security model.

**Suggested fix**: Add `enabled: doc !== null` (or `!!doc?.folder_id`) to the folders query.

### 🟡 Empty-state copy ignores the client-side title search, `src/routes/vault.tsx:1425-1449`

**Problem**: The "No documents match." / "Your vault is empty." branch keys off `browseRows.length === 0`, but `browseRows` is also filtered by the taskbar `search` text. With search text active and zero title matches on a non-empty vault, the UI says "No documents match." and the "Clear filters" button (shown only when classification/owner are set) does not clear the search box.

**Why it matters**: Minor UX confusion — the message implies filters are the cause when the invisible-to-URL search box is. AC-9 sanctions the client title filter, but the empty state should probably distinguish "no rows after search" from "no rows after filters" or at least not offer Clear filters as the remedy.

**Suggested fix**: When `query` (search text) is non-empty and produced the empty set, either show a distinct message ("No titles match your search.") or include clearing the search in the remedy.

### 🟡 Filter test asserts call counts, not the params sent, `src/routes/vault.test.tsx:246-258`

**Problem**: "sends classification and owner filters to the API and reflects them in the URL" only waits for `vaultCalls` to increment. It never captures the request URL to assert `classification=3` / `owner=asmith` were actually sent, nor that the filtered row set renders. A regression that sent the wrong param names (or dropped them) would still pass, since the MSW handler would simply return unfiltered data and the test doesn't check rows.

**Why it matters**: AC-3's core contract is that filters "compose into `classification` and `owner` query params"; the test titled for it doesn't verify that contract.

**Suggested fix**: Capture `request.url` in the MSW handler (or spy on `vaultBrowse`) and assert the params, and/or assert the rendered rows reflect the filter.

## Nits

- ⚪ `src/routes/vault-browse.ts:47` — `accessLabel` re-declares the `'own' | 'shared' | 'clearance'` union instead of importing the existing `VaultAccess` type from `infrastructure/api/vault.ts`; the two can drift.
- ⚪ `src/routes/vault.tsx:323` — `getDefaultIconPositions` still computes a `trash` slot though the Trash icon was removed per AC-9; harmless dead layout data.
- ⚪ `src/routes/vault.test.tsx:98` — `server.listen({ onUnhandledFrame: 'error' })` repeats the pre-existing `onUnhandledFrame` → `onUnhandledRequest` typo already flagged in `docs/reviews/2026-12-29-feat-api-client-session-error-handling.md`; unhandled requests warn and pass through instead of failing.
- ⚪ `src/routes/vault.tsx:60-81` — the local `LEVELS` badge map (mock views) uses a different palette than `classificationFor` in `lib/classification.ts`, so mock badges and real badges for the same level render different colors; worth converging when the mock views are replaced.

## Strengths

- `parseVaultBrowseState`/`serializeVaultBrowseState` are thorough: every malformed-input fallback in AC-5 is implemented and unit-tested, including the whitespace-owner and non-integer edge cases.
- Correct TanStack Query discipline: `enabled: isBrowseView` means mock views provably issue zero API calls (explicitly tested), query keys are param-derived so URL state drives fetching, and selection resets on query-identity change via the render-time state adjustment pattern.
- Security posture holds: `/vault` and `/vault/:id` are both behind `RequireRole` with boundary-aware prefix matching (`/vaultx` → null is tested), admin/auditor redirects are tested, the inspector renders only real fields, folder-name failure degrades to `Unfiled` without breaking the list, and classification badges always carry text labels (color is never the only signal).
- The pagination "past the end" fix (`Showing 76–60 of 60` with the real total) is covered by a dedicated regression test, matching the AC-4 formula exactly.

## Test coverage

Strong for the slice: 12 unit tests for parse/serialize/labels/formatting, 21 component tests covering default view, row mapping, folder join, `You` vs username, filter→API→URL round trip, empty/error/retry states, folders-failure degradation, paging forward/back, past-the-end behavior, the Open→detail flow, client title search, and the not-found state; guards tests cover both routes for officer/admin/auditor. Gaps: the detail page's actual field rendering is only lightly asserted (heading + one badge), the reload-loses-state behavior is untested (it is the Major above), and the owner-filter test doesn't assert request params (Minor above).

## Resolution (post review fixes)

All findings addressed in the working tree after this report:

- Major: `VaultDocumentPage` now falls back to `findVaultRow(id)` (pages `GET /v1/vault` until the id is found, preserving `owner_username`/`access`/`is_owner`) when `location.state` is absent, with a skeleton while loading. New test: "loads the document detail by id without router state".
- Minor: folders query gated on `enabled: !!doc`; empty state distinguishes search-caused empties ("No titles match your search."); filter test now captures `request.url` and asserts `classification`/`owner` params.
- Nits: `accessLabel` imports `VaultAccess`; dead `trash` icon slot removed; mock `LEVELS` palette replaced by `classificationFor`. The `onUnhandledFrame` nit was a false positive: this repo is on msw 3.x where `server.listen()` takes `onUnhandledFrame`, not the msw 2 `onUnhandledRequest`; the original code was correct and was left unchanged.
