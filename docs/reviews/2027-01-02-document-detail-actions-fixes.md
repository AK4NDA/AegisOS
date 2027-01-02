# Review, feat/vault-browse (spec 0008 fix pass), 2027-01-02

**Reviewed by**: review subagent, second pass (author: Devin)
**Scope**: 7 files + 1 untracked review doc, uncommitted (`git diff HEAD`)
**Verdict**: Approve with nits

## Summary

This is the fix pass for the first review of spec 0008. Every prior finding is resolved: 422s now map to per-field errors via `fieldErrorsFrom`/`hasFieldErrors`, body-read timeouts are wrapped into the typed `ApiError` contract, browse/folders queries are gated off in document mode, `findVaultRow` is skipped when router state satisfies AC-1, dialog errors are cleared on close, the folders-error stranding path is disabled, `revokeObjectURL` is deferred, the desktop chrome id-checks `state.doc`, the folders prefix is invalidated (AC-11), delete navigates via `documentPathPrefix`, the caller signal is composed via `AbortSignal.any`, the pending badge no longer flashes `READ ONLY`, and `.v2`-style suffixes no longer suppress the mime-derived extension. Two small residual issues remain: unmapped 422 field-error keys can produce a silent failure in the version dialog, and a few of the new branches lack test coverage.

## Prior findings verification

| #     | Prior finding                                     | Status              | Evidence                                                                                                                                                                                                                                                                            |
| ----- | ------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Major | 422s collapsed to generic message (AC-8)          | **Resolved**        | `vault-document.tsx:53-57` returns `''` when `fieldErrorsFrom` yields keys; `:697`/`:718` populate `fieldErrors` state; dialogs render per-field messages (`:233-235`, `:335-343`). Non-array 422 detail still falls back to the generic string (test at `vault.test.tsx:971-983`). |
| Minor | Body-read timeouts escaped as raw DOMException    | **Resolved**        | `client.ts:83-87` and `:124-128` wrap `res.json()`/`res.blob()` in `networkError()`; new test `client.test.ts:105-117`.                                                                                                                                                             |
| Minor | Browse queries fired in document mode             | **Resolved**        | `vault.tsx:564,569` gate on `!documentMode`; regression test `vault.test.tsx:1074-1083` asserts only `limit=100` (findVaultRow) calls fire.                                                                                                                                         |
| Minor | Stale dialog error leaked to action bar           | **Resolved**        | `closeDialog` (`vault-document.tsx:501-507`) clears `actionError`/`fieldErrors` on close; wired to all three dialogs; test `vault.test.tsx:1001-1014`.                                                                                                                              |
| Minor | Folder picker could strand doc in Unfiled         | **Resolved**        | Move button disabled on `foldersQuery.isError` (`vault-document.tsx:649`); test `vault.test.tsx:1016-1027`.                                                                                                                                                                         |
| Minor | `revokeObjectURL` raced download                  | **Resolved**        | `setTimeout(() => URL.revokeObjectURL(url), 0)` at `vault-document.tsx:623`.                                                                                                                                                                                                        |
| Minor | Router state doc not id-checked in chrome         | **Resolved**        | `vault.tsx:487-488` guards `rawStateDoc.id === documentId`; `documentRowQuery` also gated on `!stateDoc` (`:493`).                                                                                                                                                                  |
| Minor | `folders` prefix never invalidated (AC-11)        | **Resolved**        | `invalidateDocument` adds `['folders']` (`vault-document.tsx:474`); test asserts folders refetch (`vault.test.tsx:747`).                                                                                                                                                            |
| Minor | `findVaultRow` paged even with valid router state | **Resolved**        | `enabled: !!id && !stateDoc` (`vault-document.tsx:432`) and `documentMode && !stateDoc` (`vault.tsx:493`); matches AC-1 "otherwise by paging".                                                                                                                                      |
| Nit   | Caller signal discarded                           | **Resolved**        | `requestSignal` composes via `AbortSignal.any` (`client.ts:58-61`); explicit `signal` still overrides the spread in `buildInit`.                                                                                                                                                    |
| Nit   | `READ ONLY` badge while pending                   | **Resolved**        | `vault.tsx:1353-1357` renders empty string until `documentRow` resolves.                                                                                                                                                                                                            |
| Nit   | Delete hardcoded `/vault`                         | **Resolved**        | `navigate(documentPathPrefix)` (`vault-document.tsx:732`); preview passes `/__vault` (`previews.tsx:128`), matching the `/__vault` browse preview route.                                                                                                                            |
| Nit   | SECRET 403 dispatch noise                         | Accepted, unchanged | —                                                                                                                                                                                                                                                                                   |
| Nit   | `.v2` treated as extension                        | **Resolved**        | `hasKnownExtension` (`vault-browse.ts:93-98`) restricts preserved suffixes to the known mime-derived set; `Report.v2` + pdf mime now yields `Report.v2.pdf`.                                                                                                                        |

## Minor

### 🟡 Unmapped 422 field-error keys produce a silent failure, `src/routes/vault-document.tsx:53-57, 233-235, 273`

**Problem**: `describeActionError` suppresses the generic 422 message whenever `fieldErrorsFrom` returns _any_ keys, and `NewVersionDialog` only renders `fieldErrors.file`, `.title`, and `.description`. If the server returns a 422 whose `loc` derives to a different key — e.g. `['body','data','title']` → `data.title`, or a nested multipart path — the message is stored in state but never rendered, `actionError` is `''` (falsy), and the officer sees a submit that "did nothing" with no error anywhere. `MoveFolderDialog` is unaffected (it renders all values), and `DeleteDialog`/the action bar share the same silent path for any 422 with field errors, though those endpoints are unlikely to 422 this way.

**Why it matters**: The whole point of the AC-8 fix is that the officer always sees _why_ a 422 happened; an unmapped key regresses to worse-than-generic — silence.

**Suggested fix**: In `NewVersionDialog`, render any `fieldErrors` entries whose keys are not `file`/`title`/`description` (mirroring the move dialog's catch-all list), or have `describeActionError` fall back to the generic message when none of the parsed keys are displayable for the active dialog.

### 🟡 New branches lack test coverage, `src/routes/vault-browse.ts:95-98`, `src/routes/vault-document.tsx:233-235,697`, `src/infrastructure/api/client.ts:58-61`

**Problem**: Three pieces of new logic are untested: (a) `hasKnownExtension` — no test asserts `Report.v2` gains `.pdf` or that `notes.md` is preserved; (b) the version-dialog 422 → field-error path — only the _move_ dialog's mapping is tested (`vault.test.tsx:985-999`), while the version dialog's per-field rendering (`:233-235`, `:250-252`, `:269-271`) is not; (c) `AbortSignal.any` composition — the caller-signal path in `requestSignal` has no test (the body-read timeout test covers only the no-signal branch).

**Why it matters**: Test signal is configured; the first review explicitly noted the missing 422 test as the gap that would have caught the original miss. The version-dialog variant is the more likely 422 source (multipart validation) and is the untested one.

**Suggested fix**: Add a version-upload 422 test asserting the field message renders next to the matching input, a `downloadFilename`/`.v2` case, and optionally a client test asserting a caller `signal` aborts the request.

## Nits

- ⚪ `src/routes/vault-document.tsx:501-507` — `closeDialog` also clears a pre-existing _action-bar_ error (e.g. a failed download) when any dialog closes; harmless but slightly broader than "clear dialog errors".
- ⚪ `src/routes/vault-document.tsx:649` — when `foldersQuery` errors the Move button is disabled with no inline retry affordance; recovery depends on window-focus refetch or a later mutation invalidation. Acceptable, worth a tooltip or retry later.
- ⚪ `src/infrastructure/api/client.ts:58-61` — `AbortSignal.any` is Baseline 2024; fine for the Vite 8 target, just confirm the supported-browser floor if one exists.

## Strengths

- The 422 fix is well-factored: field-error extraction stays in `infrastructure/api/errors.ts`, presentation only maps keys to fields, and the non-array-422 fallback preserves the old generic message (covered by the existing `patchStatus: 422` test).
- Gating both `documentRowQuery` (chrome) and `rowQuery` (page) on `!stateDoc` removes the duplicate `findVaultRow` paging walk entirely and matches AC-1's "otherwise by paging" phrasing exactly.
- New regression tests are targeted and behavioral: folders-refetch count, browse-query exclusion via `limit=100` URL inspection, dialog-error clearing, and the folders-error disabled state.

## Test coverage

Configured (Vitest + Testing Library + MSW). Could not execute the suite in this environment (no Node runtime available to the reviewer); coverage assessed by inspection. Prior gaps are closed for move-422, dialog-close clearing, folders-error gating, browse-query gating, and body-read timeout. Remaining gaps are the three items in the Minor section above. `pnpm vitest run` / `pnpm lint` should be run before merge to confirm green.
