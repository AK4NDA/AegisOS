# Review, feat/vault-browse (spec 0008 document detail & actions), 2027-01-02

**Reviewed by**: review subagent (author: Devin)
**Scope**: 17 files (13 code/test), branch-equivalent `git diff 0b98783..HEAD` vs `main`
**Verdict**: Changes requested

## Summary

The change replaces the `/vault/:id` placeholder with a real document detail page rendered inside the persistent vault desktop (`/vault/*` splat), adds the five document endpoints to the API layer, request timeouts to the fetch client, and ~680 lines of owner actions (download, new version, move, delete) with dialogs. Test coverage is genuinely strong — 82 tests pass locally across the touched files, and most ACs are exercised. The headline issue is a spec contract miss: AC-8 requires server 422s to map to field errors, but the implementation collapses them to a generic string and ignores the existing `fieldErrorsFrom`/`hasFieldErrors` helpers. A cluster of smaller issues around error-contract edges, stale dialog errors, and redundant vault fetching round out the rest.

## Major

### 🟠 Server 422s do not map to field errors (AC-8 miss), `src/routes/vault-document.tsx:42-55`

**Problem**: `describeActionError` returns the generic `'Check the entered values and try again.'` for any 422 before even inspecting `error.detail`. AC-8 of spec 0008 explicitly requires "422 to field errors". The codebase already has `fieldErrorsFrom`/`hasFieldErrors` in `src/infrastructure/api/errors.ts:33-46` built for exactly this FastAPI `loc`/`msg` detail shape, and it is used nowhere in presentation code.

**Why it matters**: When the server rejects a version upload or move with a 422 (e.g. a field the client did not pre-validate), the officer gets a vague message instead of per-field guidance, and the detail payload the API deliberately sends is discarded. This is a written acceptance criterion, not a preference.

**Suggested fix**: In the version/move submit paths, check `hasFieldErrors(error)` and route `fieldErrorsFrom(error)` into the dialogs' `errors` record (or an equivalent per-field display) instead of the single `actionError` string. At minimum, fall through to `error.detail` when it is a string rather than short-circuiting on status 422.

## Minor

### 🟡 Body-read timeouts escape as raw DOMException, not ApiError, `src/infrastructure/api/client.ts:78` and `:115`

**Problem**: `AbortSignal.timeout(timeoutMs)` stays armed after `fetch` resolves, so it also governs `res.json()` (line 78) and `res.blob()` (line 115). If the body stalls past the timeout, those awaits reject with a `DOMException` named `TimeoutError` — outside the try/catch — so it bypasses `networkError()`, `dispatchApiError()`, and the typed `{ status, detail }` contract the project mandates.

**Why it matters**: A slow 25 MB document download on a constrained network is exactly the case the 120 s transfer timeout was added for; the user would get an unclassified error rather than "Request timed out", and no global error dispatch occurs.

**Suggested fix**: Wrap the body consumption (`res.json()`, `res.blob()`) in the same try/catch → `networkError()` mapping, or catch and rethrow as `ApiError(0, 'Request timed out')` when `isTimeout(cause)`.

### 🟡 Browse queries still fire in document mode, duplicating vault fetches, `src/routes/vault.tsx:560-569`

**Problem**: `vaultQuery` and `foldersQuery` are gated only on `isBrowseView`, which stays true on `/vault/<id>` URLs. Opening a document therefore fires `GET /v1/vault` (page 1) for the browse list _and_ `findVaultRow`, which pages through `GET /v1/vault` again until the row is found — the same endpoint fetched twice per document open.

**Why it matters**: `findVaultRow` is already O(pages); layering a redundant browse fetch on every document navigation is wasted bandwidth on what may be a constrained network, and the browse list is not rendered in document mode anyway.

**Suggested fix**: Add `&& !documentMode` to the `enabled` flags of `vaultQuery` and `foldersQuery` (the document page has its own folders query).

### 🟡 Stale dialog error leaks into the action bar after the dialog closes, `src/routes/vault-document.tsx:617-621`

**Problem**: `actionError` is shared between the inline action bar and all three dialogs. The action-bar error paragraph is suppressed while any dialog is open (`!versionDialogOpen && !moveDialogOpen && !deleteDialogOpen`), but closing a dialog after a failed submit leaves `actionError` set, so the dialog's error suddenly reappears as a page-level alert with no context.

**Why it matters**: Confusing UX — an error about "file too large" pops up in the toolbar area after the user cancelled the upload dialog.

**Suggested fix**: Clear `actionError` (and `stepUpNotice`) in each dialog's `onOpenChange(false)` path, or scope dialog errors to dialog-local state.

### 🟡 Folder picker can strand a document in "Unfiled" on folders-query failure, `src/routes/vault-document.tsx:592-600, 286-289`

**Problem**: The Move folder button is disabled only while `foldersQuery.isPending`; if the folders query _errors_, the dialog still opens with `folders={[]}` — just the `Unfiled` option — and submitting sends `folder_id: null`. `currentInList` is false for any real `folder_id`, so the picker also defaults to `Unfiled`, visually indistinguishable from "no change".

**Why it matters**: A transient `GET /v1/folders` failure turns the move dialog into a one-click "move to Unfiled" with no warning.

**Suggested fix**: Disable the Move button (or show an error/retry inside the dialog) when `foldersQuery.isError`, and consider disabling submit when the folder list failed to load.

### 🟡 `URL.revokeObjectURL` races the download start, `src/routes/vault-document.tsx:563-568`

**Problem**: The blob URL is revoked synchronously immediately after `anchor.click()`. Some browsers can cancel the download if the URL is revoked in the same task.

**Why it matters**: Intermittent "download did nothing" reports, hardest to reproduce of all the findings here.

**Suggested fix**: Revoke on a `setTimeout(..., 0)` (or after a `load`/`click` tick) instead of synchronously.

### 🟡 Router state doc is not id-checked in the desktop chrome, `src/routes/vault.tsx:487,494`

**Problem**: `VaultDocumentPage` correctly ignores `state.doc` when `state.doc.id !== id` (AC-1), but `VaultDesktop`'s `stateDoc` fallback for the window title/breadcrumb/classification badge applies `location.state.doc` unconditionally. A mismatched state entry would show the wrong title and classification chip in the chrome until `findVaultRow` resolves (and forever if it returns null, since `documentRowQuery.data` of `null` still wins — actually `null !== undefined` so it does win; the risk window is only while pending or on query error).

**Why it matters**: Small, but it is exactly the mismatch AC-1 calls out, applied inconsistently in the same change.

**Suggested fix**: Apply the same `state.doc.id === documentId` guard used in `vault-document.tsx:389`.

### 🟡 `folders` queries are never invalidated after mutations (AC-11 literal miss), `src/routes/vault-document.tsx:431-434`

**Problem**: `invalidateDocument` invalidates the `['vault']` and `['documents']` prefixes, covering browse rows, the vault row, and versions — but `queryKeys.folders` is `['folders','list']`, outside both prefixes. AC-11 lists folders among the queries to invalidate.

**Why it matters**: Harmless today (move/version/delete do not change folder names), so this is contract hygiene rather than a live bug — but the AC says folders, and a future mutation that does affect folders would silently go stale for 30 s (`staleTime`).

**Suggested fix**: Add `invalidateByPrefix(queryClient, ['folders'])` to `invalidateDocument`.

### 🟡 `VaultDocumentPage` always pages `findVaultRow` even when router state satisfies AC-1, `src/routes/vault-document.tsx:390-394`

**Problem**: `rowQuery` has `enabled: !!id` unconditionally (the pre-change code used `enabled: !stateDoc && !!id`). Every document open with valid router state still triggers the O(pages) `GET /v1/vault` paging walk, purely to confirm/refresh data the state already provided.

**Why it matters**: On a large vault this is the most expensive call in the feature, fired on every navigation even when avoidable; combined with the browse-query duplication above, one document click can issue several full-vault page fetches.

**Suggested fix**: Either gate on `!stateDoc` (accepting state as authoritative until invalidation) or keep the refresh but deduplicate/document the cost; at minimum confirm this was a deliberate trade-off, since the spec's "otherwise by paging" phrasing implies state short-circuits the lookup.

## Nits

- ⚪ `src/infrastructure/api/client.ts:67` — `signal: AbortSignal.timeout(...)` silently discards any caller-supplied `signal` from `RequestOptions` (which extends `RequestInit`); either omit `signal` from the options type or compose signals.
- ⚪ `src/routes/vault.tsx:1352` — the chrome badge reads `READ ONLY` while `documentRow` is still pending (only the title falls back to `'Document'`); consider a neutral placeholder until the row resolves.
- ⚪ `src/routes/vault-document.tsx:673` — delete navigates to hardcoded `'/vault'`, ignoring the `documentPathPrefix` prop pattern used everywhere else in the desktop; breaks the `/__vault/doc` preview route's delete flow.
- ⚪ `src/routes/vault-document.tsx:611-616` — every SECRET+ download attempt 403s through `dispatchApiError`, which fires `refreshSession()` (an extra `/auth/me` refetch) before the step-up notice is shown; harmless but noisy.
- ⚪ `src/routes/vault-document.tsx:65` — `downloadFilename` treats any trailing `.ext` (e.g. `Report.v2`) as "already has an extension" and skips appending the mime-derived one; a PDF saved as `Report.v2` may confuse users. Consider restricting to known extensions.

## Strengths

- Excellent test coverage for the riskiest paths: filename sanitization/extension derivation, multipart field omission, folder `null` vs id, step-up notice, 404 → not-found flip, read-only gating, and the new desktop document mode are all covered; 82 tests pass.
- `state.doc.id === id` guarding of router state, identical not-found rendering for missing/unreadable docs, and owner-only affordances all match the spec's security invariants; nothing touches web storage and downloads stay in memory.
- The timeout work in `client.ts` is cleanly factored (`isTimeout`/`networkError`) and covered by a dedicated test; sharing `DOCUMENT_MIME_TYPES`/size constants between client validation and the `accept` attribute avoids drift.

## Test coverage

Configured (Vitest + Testing Library + MSW). New logic is well covered: API functions, helpers, and the full page including all four actions and failure paths. Gaps worth noting: no test asserts 422 → field-error mapping (the AC-8 miss above would have been caught by one), no test for body-read timeout → ApiError, and the stale `actionError`-after-dialog-close path is untested. `pnpm vitest run` on the four touched test files: 82/82 pass.
