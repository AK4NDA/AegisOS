# 0001 rationale: AegisOS frontend stack

## Context

AegisOS needs a new frontend. The backend already exists: a FastAPI service exposing `/v1` with session cookie auth (HttpOnly, SameSite=Lax, Secure in prod), optional TOTP MFA, 5 level clearance, folders, vault browse and search, document versions, shares, step up grants for SECRET+ downloads, admin user management, alerts, and an auditor audit log. The contract is documented in `frontend-integration-guide.md`, and FastAPI serves an OpenAPI schema. The frontend is an internal, auth walled, compliance facing tool: no SEO, dense OS style layouts, dark and light themes, WCAG expectations, and a strict "no third party telemetry" posture for classified data. The workspace is greenfield: no source files, no manifest, no AGENTS.md yet. Scope feature #1 (Stack & architecture) links this spec; build approach is Tracer Bullet, workflow GA.

## Options considered

### Option 1: React SPA on Vite with a typed OpenAPI client

A client rendered single page app: React 19 + TypeScript scaffolded by Vite, Tailwind CSS v4 with shadcn style Radix primitives, TanStack Router for routes, TanStack Query for server state, Zustand for client state, openapi typescript generated types behind a small owned fetch wrapper, Vitest + RTL + Playwright for tests, pnpm + Biome for tooling, Node 22 LTS, static build served same origin as the API.

**Pros**:
- Maximum ecosystem, docs, and hiring pool for a dense internal UI.
- Type safe contract with the existing API via generated types.
- Same origin cookie auth with zero CORS work.
- Fast dev loop and small runtime footprint; no server to operate.

**Cons**:
- No SSR or SEO (irrelevant behind auth).
- Two TanStack libraries to learn (mitigated by installed skills).
- Schema regeneration must be rerun when the API changes.

### Option 2: Next.js full stack framework

React framework with server rendering, server components, and API routes built in.

**Pros**:
- One framework covers UI and any future server needs; strong defaults.

**Cons**:
- SSR machinery this auth walled app does not need; heavier build and mental model.
- Same origin serving still required for cookies, so the extra capability buys nothing here.
- Larger surface for a small team to hold in their heads.

### Option 3: Vue or Svelte SPA

Vue 3 + Vite or SvelteKit as the framework, same surrounding layers.

**Pros**:
- Both are excellent frameworks with smaller bundles (Svelte) or gentler learning curve (Vue).

**Cons**:
- Smaller ecosystem for enterprise UI libraries and agent skills.
- The team's existing skill and design material (shadcn style components) is React centric.

### Option 4: Backend served templates or server rendered app

Server rendered HTML from the FastAPI backend (e.g. Jinja templates or a Python web framework UI).

**Pros**:
- Single deployable, no JS build pipeline.

**Cons**:
- The approved designs are a rich client side OS workspace; server rendered pages would fight the interaction model and lose the typed SPA ecosystem.

## Rationale

Option 1 wins because the product is a dense, interaction heavy, auth walled client app and the backend contract is already fixed and documented. React + Vite is the boring, well understood choice with the largest ecosystem; every other layer (TanStack Query and Router, Tailwind, Radix primitives, Vitest, Playwright, Biome, pnpm) is the current mainstream pick for exactly this shape, verified against the live landscape on 2026-12-23. Same origin deployment was chosen over a separate static host specifically so the HttpOnly session cookie works without CORS or token storage, which is the simplest secure posture for a classified tool. The typed client uses openapi typescript plus an owned fetch wrapper rather than openapi fetch, because openapi fetch entered maintenance mode in 2025; Orval was the runner up but generates more surface than needed.

RECOMMEND items settled while writing: Node 22 LTS pinned via `.nvmrc` and `engines`; directory layout is feature folders (`src/features/<area>/` with colocated components, hooks, and API calls, `src/shared/` for cross feature primitives); environment config is `VITE_` prefixed vars with a committed `.env.example` and gitignored real env files; English only, no i18n framework; browser target is the last 2 versions of Chrome, Edge, Firefox, and Safari.

## References

**Project sources** (verifiable, in this repo):
- `frontend-integration-guide.md`: the `/v1` API contract, auth flows, step up dance, and error envelope this stack must serve.
- `design/stitch_secure_os_document_platform/aegisos_design_system.md`: the Tactical Obsidian design system the styling layer implements (dark and light themes).
- `docs/scope/scope.md`: feature list, Tracer Bullet build approach, GA workflow tier.

**Practices & standards**:
- Monolith first: one SPA deployable, no microservices or premature infrastructure.
- Boring technology: proven mainstream tools over novel ones for a compliance product.
- Deny by default and no third party telemetry: no error data leaves the deployment.
- Type safe API contract: generate types from the OpenAPI schema rather than hand maintaining interfaces.

**Links** (web verified during the landscape check, 2026-12-23):
- Vite: https://vite.dev
- React: https://react.dev
- Tailwind CSS v4 Vite install: https://tailwindcss.com/docs/installation/using-vite
- TanStack Query: https://tanstack.com/query/latest
- TanStack Router: https://tanstack.com/router/latest
- TypeScript: https://www.typescriptlang.org
- Vitest: https://vitest.dev
- React Testing Library: https://testing-library.com/docs/react-testing-library
- Playwright: https://playwright.dev
- openapi typescript: https://openapi-ts.dev
- Orval (runner up considered): https://orval.dev
- Zustand: https://zustand.docs.pmnd.rs
