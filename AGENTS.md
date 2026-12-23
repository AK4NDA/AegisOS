# AegisOS Document Vault

Classified document sharing platform for defense and enterprise compliance teams. This repo holds the officer facing frontend (`frontend/`); the backend `/v1` API (FastAPI) lives elsewhere and is consumed same origin.

## Stack

- **Language / Runtime**: TypeScript (strict), Node 22 LTS (`.nvmrc`; `engines >=22`)
- **Framework**: React 19 + Vite 8 SPA, Tailwind CSS v4, shadcn style primitives on Radix
- **Key dependencies**: TanStack Router, TanStack Query, Zustand, openapi typescript generated client
- **Package manager**: pnpm (run everything inside `frontend/`)
- **Decided in**: `docs/specs/0001-aegisos-frontend-stack/` (API contract in `frontend-integration-guide.md`)

## Build approach

Tracer Bullet: prove the whole pipe end to end before thickening any segment; each slice is a real working path through auth, API, and UI.

## Commands

```bash
cd frontend && pnpm install   # install
cd frontend && pnpm dev       # dev server, proxies /v1 to the API (VITE_DEV_API_ORIGIN)
cd frontend && pnpm build     # typecheck + production build
cd frontend && pnpm lint      # oxlint today; Biome lands with /develop tooling
cd frontend && pnpm test      # Vitest convention recorded; runner arrives with /test
```

## Specs

Stored in `docs/specs/`. Format: `docs/specs/NNNN-title.md` (directory specs use `NNNN-title/index.md` + `rationale.md`). Feature scope lives in `docs/scope/`.

## Rules

- Functions are pure by default; push I/O and network calls to the edges and keep them explicit.
- Data is immutable: `const`, `readonly`, copy on write; never mutate in place.
- Prefer function composition over classes; a plain function beats a class unless lifecycle demands one.
- No shared mutable module state; module level values are constants only (Zustand stores are the sanctioned exception).
- Transform with `map` / `filter` / `reduce` where it reads better than an imperative loop.
- Avoid `null`; use `undefined` with union types or explicit optional fields.
- Expected failures return explicit error values or throw at a named boundary; the API client unwraps the `detail` envelope in exactly one place.
- TypeScript `strict` stays on: no `any`, no unchecked casts.
- Named exports only; no default exports except where a framework requires it (route files, `main.tsx`).
- Validate `VITE_` env vars at startup and fail fast with a clear message.
- UI meets WCAG 2.1 AA: keyboard navigable, visible focus, semantic landmarks, sufficient contrast in both themes.
- Conventional commit messages (`feat:`, `fix:`, `chore:`, ...).
- The API is deny by default: a 404 on an unreadable document is intentional; never reveal why access was denied.

## Git

- integration: on
- branch prefix: feat/
- commit: per-milestone

## Agent skills

- [tanstack-query](.agents/skills/tanstack-query/): `tanstack-skills/tanstack-skills`, server state and cache patterns
- [tanstack-router](.agents/skills/tanstack-router/): `tanstack-skills/tanstack-skills`, type safe routes and loaders
- [vite](.agents/skills/vite/): `antfu/skills`, Vite config, plugins, builds
- [vitest](.agents/skills/vitest/): `antfu/skills`, unit tests, mocking, coverage
- [tailwindcss](.agents/skills/tailwindcss/): `hairyf/skills`, Tailwind v4 utilities and theme tokens
- [vercel-react-best-practices](.agents/skills/vercel-react-best-practices/): `vercel-labs/agent-skills`, React performance patterns
- [playwright-cli](.agents/skills/playwright-cli/): `microsoft/playwright-cli`, browser automation
- [playwright-best-practices](.agents/skills/playwright-best-practices/): `currents-dev/playwright-best-practices-skill`, e2e patterns and a11y checks
- [web-ui-radix-ui](.agents/skills/web-ui-radix-ui/): `agents-inc/skills`, Radix primitives and accessibility
- [zustand-state-management](.agents/skills/zustand-state-management/): `jezweb/claude-skills`, typed Zustand stores

MCP servers: Playwright MCP (recommended), Tailwind official MCP (recommended), React official MCP (recommended), OpenAPI MCP (recommended)

## Context files

<!-- Nested AGENTS.md files are listed here as they are created -->

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
