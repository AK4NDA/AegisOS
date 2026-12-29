# Verify: api client, session and error handling · spec 0003 · verified 2026-12-29

_Runtime proof run against `pnpm dev` on `http://localhost:5174` with `VITE_API_BASE_URL=http://localhost:8787/v1` pointed at a scratch mock API (node http server, CORS enabled, mode switched via a file), plus a second dev server on `:5175` for the bad env case, plus the command suite._

## Commands

- [x] `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build` → all exit 0; vitest 43 tests across client, errors, session module, useSession hook, gating → AC-1 through AC-10 (logic coverage)

## UI / manual

- [x] `GET /v1/auth/me` → 401, open `/` → redirected to `/login`, sign in placeholder renders, no white screen → AC-3, AC-4, AC-9, AC-10
- [x] `/me` → user profile (`mfa_enrolled: true`, role `user`, clearance 3), open `/vault` → shell renders: header shows "Officer One", USER badge, CONFIDENTIAL stamp; nav shows Vault, Search, Shared with me, Folders, Profile only (no Users, Audit, Alerts) → AC-4, AC-6
- [x] `/me` → admin profile, open `/users` → nav shows Users, Alerts, Profile only; no clearance stamp (role is not `user`) → AC-6
- [x] Active session visiting `/login` → redirected to role landing (`/users` for admin; `landingPathFor` verified for user → `/vault` via nav target) → AC-4
- [x] `/me` → `mfa_enrolled: false`, open `/vault` → redirected to `/mfa/enroll`, enroll placeholder renders → AC-4
- [x] Mock API killed, open `/vault` → bootstrap error banner "Something went wrong / Could not reach the server" plus Retry button; mock restarted, pressed Retry → session recovered to active shell → AC-4
- [x] `/me` → user profile but `POST /v1/auth/logout` → 401, pressed Log out → toast "Your session has expired. Please sign in again." and navigation to `/login` → AC-3
- [x] Second dev server with `VITE_API_BASE_URL=not-a-url` → app throws before render, page body stays empty (fail fast at startup) → AC-1
- [x] `/mfa/enroll`, `/mfa`, `/login` routes all resolve to their placeholders; guarded `*` route renders `PlaceholderPage` inside `AppShell` → AC-9, AC-10

## Acceptance-criteria coverage

- AC-1 credentials, body modes, base URL validation → client unit tests (credentials include asserted on fetch init, JSON/FormData/blob paths) + bad env runtime check above
- AC-2 typed ApiError, detail unwrap, reason/retry_after/step up fields, status 0 → `client.test.ts`, `errors.test.ts`; runtime 401 produced the session expired toast proving dispatch wiring
- AC-3 action map → runtime: 401 cleared session + toast + `/login`; unit tests cover 403 enroll navigation, 429 locked pass through, rate limit toast, integrity severe toast, 422 `fieldErrorsFrom` loc stripping; 403 `insufficient_clearance` and 404 pass through by design (no global action)
- AC-4 `/me` bootstrap → all four session outcomes observed live: active (user, admin), enrolling, anonymous (401 → `/login`), bootstrapError with working retry
- AC-5 step up grant holder → `session.test.ts` covers set/get/expiry/epoch clear; no UI triggers it yet (owned by download feature per spec Follow-up)
- AC-6 gating → runtime nav filtering for `user` and `admin` roles matches the capability matrix; `gating.test.ts` covers deny by default and `clearanceAtLeast`
- AC-7 typed auth endpoints → all seven functions exist in `src/infrastructure/api/auth.ts`; login/mfa/logout exercised through the session flow
- AC-8 QueryClient defaults → `staleTime` 30s, `refetchOnWindowFocus`, retry predicate (`failureCount < 1 && status === 0`) present in `src/infrastructure/query-client.ts`; key convention `['auth','me']` present; `invalidateByPrefix` helper added post verify and covered by `query-client.test.ts` (invalidates `['auth', ...]` subtree, leaves `['vault', ...]` untouched)
- AC-9 route table → `/login`, `/mfa`, `/mfa/enroll`, guarded shell with `*` placeholder all observed live; react-router and @tanstack/react-query installed
- AC-10 no white screens → every exercised state rendered (skeleton during unknown, error banner on bootstrapError, shell, placeholders); root `ErrorBoundary` wraps the app in `main.tsx` (render crash path not directly triggered, no throwing route exists yet)
