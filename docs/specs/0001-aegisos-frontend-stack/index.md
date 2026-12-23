# 0001. AegisOS frontend stack

**Date**: 2026-12-23
**Status**: Accepted

## Summary

This spec picks the stack for the AegisOS officer frontend, the web app that talks to the existing FastAPI `/v1` API. It is a React single page app (a client rendered app with no server rendering) built with Vite and TypeScript, styled with Tailwind CSS v4 and accessible UI primitives, routed with TanStack Router, and fed by TanStack Query for server data. It deploys as a static build served on the same origin as the API so cookie sign in works with no CORS setup. This is a decision record only; the scaffold work happens when the Stack & architecture feature is built.

## Decision

**Chosen option**: Option 1: React SPA on Vite with a typed OpenAPI client.

The frontend is a React 19 + TypeScript SPA scaffolded by Vite, styled with Tailwind CSS v4 plus shadcn style accessible primitives on Radix, routed by TanStack Router, with server state in TanStack Query, small client state in Zustand, and a typed fetch client generated from the backend OpenAPI schema by openapi typescript. Tooling is pnpm, Biome for lint and format, Vitest + React Testing Library for unit tests, and Playwright for end to end. Node 22 LTS, modern evergreen browsers, WCAG 2.1 AA, same origin deployment, and no external telemetry.

**Implementation skills**: `tanstack-query` (`tanstack-skills/tanstack-skills`, `.agents/skills/tanstack-query/`) · `tanstack-router` (`tanstack-skills/tanstack-skills`, `.agents/skills/tanstack-router/`) · `vite` (`antfu/skills`, `.agents/skills/vite/`) · `vitest` (`antfu/skills`, `.agents/skills/vitest/`) · `tailwindcss` (`hairyf/skills`, `.agents/skills/tailwindcss/`) · `vercel-react-best-practices` (`vercel-labs/agent-skills`, `.agents/skills/vercel-react-best-practices/`) · `playwright-cli` (`microsoft/playwright-cli`, `.agents/skills/playwright-cli/`) · `playwright-best-practices` (`currents-dev/playwright-best-practices-skill`, `.agents/skills/playwright-best-practices/`)

## Proposed stack

| Layer | Choice | Reason |
|---|---|---|
| Language | TypeScript (strict) | The whole API contract is typed; type safety is the cheapest defense against contract drift. |
| Framework | React 19 + Vite SPA | Largest ecosystem for a dense internal tool; Vite gives fast dev loops; no SSR needed behind auth. |
| Styling | Tailwind CSS v4 + shadcn style primitives on Radix | Maps cleanly onto the Tactical Obsidian tokens; Radix gives accessible behavior for free. |
| Routing | TanStack Router | Type safe routes and search params that pair with TanStack Query loaders. |
| Server state | TanStack Query v5 | Caching, retries, and invalidation for documents, folders, and profile out of the box. |
| Client state | Zustand | Tiny store for session and UI state; no provider boilerplate. |
| API client | openapi typescript + own typed fetch wrapper | Types regenerate from `/openapi.json`; we own the fetch layer since openapi fetch is in maintenance mode. |
| Auth | Backend owned cookie session; `credentials: "include"` | Same origin deployment makes the HttpOnly cookie work with zero CORS or token storage. |
| Testing | Vitest + React Testing Library + Playwright | Fast unit and component tests plus a thin e2e layer for the critical flows. |
| Tooling | pnpm + Biome | Fast installs and one fast linter/formatter for the whole repo. |
| Runtime | Node 22 LTS | Current LTS, satisfies Vite 8 requirements with headroom. |
| Deployment | Static build served same origin as the API | Cookie auth works with no CORS; one deployable surface for an internal tool. |
| Accessibility | WCAG 2.1 AA | Compliance facing product; keyboard, focus, and contrast are requirements not nice to haves. |
| Observability | Error boundaries + console logging only | Classified product; no third party telemetry leaves the deployment. |

Layers the backend already owns (database, auth verification, file storage, audit) are intentionally absent: this spec covers only the frontend.

## Configuration and client conventions

Decisions the scaffold and every later feature rely on, settled here so no builder invents them:

- **Environment**: `VITE_API_BASE_URL` (defaults to `/v1`, same origin in production) and `VITE_SESSION_COOKIE_NAME` (defaults to `session`). A committed `.env.example` documents them; real `.env` files are gitignored. No secrets ever live in `VITE_` vars.
- **Dev proxy**: `vite.config.ts` sets `server.proxy` for `/v1` to the backend dev origin (env overridable), so development is same origin and cookie auth behaves exactly as production.
- **Type generation**: an npm script `generate:types` runs `openapi-typescript` against `${VITE_API_BASE_URL}/openapi.json` (overridable via `VITE_OPENAPI_SCHEMA_URL`) and writes `src/api/schema.ts`. Run it whenever the API changes and in CI before build; Vite cache is invalidated on schema change.
- **API client shape**: the generated types sit behind one owned fetch wrapper instantiated with the env base URL, `credentials: "include"` by default, and one place that unwraps the `detail` error envelope, maps 401/403/404/409/413/415/422/429, and handles `retry_after_seconds` backoff on 429.
- **Session and step up state**: one Zustand store (`useAuthStore`) holds `sessionUser`, `pendingMFAToken` with expiry, and `stepUpGrant` with expiry. It is populated from `GET /v1/auth/me` on boot, cleared on logout, 401, or grant expiry, and gates protected routes: no session redirects to login, `mfa_enrolled: false` redirects to enrollment.
- **Theme**: stored in `localStorage` under `aegis-theme`, read and applied to the document class before first paint to avoid a flash.
- **Error boundaries**: one root boundary at app entry plus per route `errorComponent` on TanStack Router routes; logging is structured console output only, no external telemetry.
- **Shared constants**: clearance integer to label mapping (1 UNCLASSIFIED through 5 TOP SECRET) lives in `src/lib/classification.ts` and is reused by every screen.
- **Icons**: Lucide React through the shadcn style primitives; custom SVGs live in `src/assets/` and import as components.
- **Node and browsers**: `.nvmrc` pins Node 22 and `package.json` `engines` enforces `>=22 <23`; `.browserslistrc` targets the last 2 versions of Chrome, Edge, Firefox, and Safari.
- **Build output**: Vite default `dist/`, served by the API or a reverse proxy on the same origin.

## Consequences

**Positive**:
- Type safe end to end from the OpenAPI schema to components, so contract drift surfaces at build time.
- Same origin cookie auth removes an entire class of CORS and token storage bugs.
- The stack is the most common modern React SPA shape, so hiring, docs, and agent skills are all abundant.

**Negative / tradeoffs**:
- Client side rendering means no SEO and a brief loading shell; irrelevant behind login but worth noting.
- Regenerating types from the schema adds a build step that must run whenever the API changes.
- TanStack Router has a smaller community than React Router; the installed skill covers its conventions.

**Neutral**:
- The backend serves the built SPA (or a reverse proxy does); the repo gains a static build output step.
- No i18n framework is installed; the product is English only for now.

## Follow-up

- [ ] Connect the MCP servers chosen during design (Playwright, Tailwind official, React official, OpenAPI) in MCP settings; the agent uses them automatically once connected.
- [ ] Registry installs for Biome, Zustand, and OpenAPI skills failed during discovery; consider alternates or vendor equivalents before `/audit`.
- [ ] Record the installed skills and declined MCP options in root `AGENTS.md` (`## Agent skills`) via `/audit` or `/sync`.

## Rationale

Reasoning, options considered, and references: see [rationale.md](rationale.md).
