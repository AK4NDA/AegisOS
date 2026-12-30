# AegisOS Vault

Web frontend for the classified document vault: three roles (officer, admin, auditor) over the `/v1` API. Product behavior is defined by `frontend-product-spec.md`; API mechanics by `frontend-integration-guide.md`; feature plan in `docs/scope/`.

## Stack

- **Language / Runtime**: TypeScript (strict), Node LTS via pnpm
- **Framework**: React 19 + Vite 8 (Rolldown), React Compiler enabled
- **Key dependencies**: react, react-dom (only deps installed so far; routing, data fetching, forms, and styling are planned per the product spec open decisions)
- **Package manager**: pnpm

## Build approach

Tracer Bullet: each scope slice runs end to end through UI, API client, and error handling before the next starts.

## Commands

```bash
# Install
pnpm install

# Dev server
pnpm dev

# Build
pnpm build

# Lint
pnpm lint

# Preview production build
pnpm preview
```

## Specs

Stored in `docs/specs/`. Format: `docs/specs/NNNN-title.md`.

## Rules

- Architecture: Clean Architecture. Layers `domain` (entities, value objects), `application` (use cases), `infrastructure` (API clients, browser APIs), `presentation` (React UI). Dependencies point inward only; `domain/` has zero framework or I/O imports.
- Use cases are thin orchestrators calling domain logic and infrastructure interfaces; business rules live in entities.
- Cross boundary data uses DTOs or plain objects; no domain entities leak into components.
- Folder structure groups by layer, with feature level grouping inside `presentation/`.
- TypeScript strict: no `any`, exhaustive types, strict null checks.
- One consistent error handling pattern for API and unexpected errors, built on the typed `{ status, detail }` contract from the integration guide.
- Validate environment variables at startup; fail fast on missing or malformed config.
- Named exports only, no default exports.
- Accessibility baseline WCAG AA on all UI; color is never the only signal.
- Security posture is non negotiable: no tokens or secrets in web storage, no polling of forbidden endpoints, deny by default rendered silently.

## Tooling

- Lint: Oxlint (installed). Format: Oxfmt (to be installed by `/develop tooling`).
- Pre commit gate: lint + format + typecheck on every commit.
- Testing: unit and integration tests with Vitest (runner installed by `/test`).
- CI: basic GitHub Actions check on push and PR (lint, typecheck, test).

## Git

- integration: on
- branch prefix: feat/
- commit: per-milestone

## Agent skills

Workflow pipeline (scope, architect, develop, check, test, debug, audit, sync, document) plus stack skills:

- [scope](.agents/skills/scope/): `jsmastery-pro/skills`, turn ideas into the feature scope
- [architect](.agents/skills/architect/): `jsmastery-pro/skills`, design features and write specs
- [develop](.agents/skills/develop/): `jsmastery-pro/skills`, build features from specs
- [check](.agents/skills/check/): `jsmastery-pro/skills`, verify behavior and review code
- [test](.agents/skills/test/): `jsmastery-pro/skills`, write test suites for changes
- [debug](.agents/skills/debug/): `jsmastery-pro/skills`, root cause bug fixing
- [audit](.agents/skills/audit/): `jsmastery-pro/skills`, bootstrap and gap fill AGENTS.md context
- [sync](.agents/skills/sync/): `jsmastery-pro/skills`, reconcile docs and scope after changes
- [document](.agents/skills/document/): `jsmastery-pro/skills`, write PRs, changelogs, release notes
- [react](.agents/skills/react/): `thongdn-it/react-agent-skills`, React 19 patterns
- [react-hook-form](.agents/skills/react-hook-form/): `thongdn-it/react-agent-skills`, form state and validation
- [shadcn](.agents/skills/shadcn/): `thongdn-it/react-agent-skills`, shadcn/ui components
- [tailwind](.agents/skills/tailwind/): `thongdn-it/react-agent-skills`, Tailwind CSS v4
- [tanstack-query](.agents/skills/tanstack-query/): `thongdn-it/react-agent-skills`, server state and caching
- [vitest](.agents/skills/vitest/): `thongdn-it/react-agent-skills`, Vitest test patterns
- [zod](.agents/skills/zod/): `thongdn-it/react-agent-skills`, schema validation
- [typescript](.agents/skills/typescript/): `thongdn-it/react-agent-skills`, TypeScript depth
- [react-router](.agents/skills/react-router/): `remix-run/react-router`, routing, loaders, navigation
- [playwright](.agents/skills/playwright/): `thongdn-it/react-agent-skills`, E2E test patterns
- [msw](.agents/skills/msw/): `thongdn-it/react-agent-skills`, API mocking in tests
- [ui-design](.agents/skills/ui-design/): `thongdn-it/react-agent-skills`, UI/UX and accessibility guidance
- [web-design-guidelines](.agents/skills/web-design-guidelines/): `thongdn-it/react-agent-skills`, UI review checklist
- [vercel-react-best-practices](.agents/skills/vercel-react-best-practices/): `vercel-labs/react`, React performance patterns
- [vercel-composition-patterns](.agents/skills/vercel-composition-patterns/): `vercel-labs/react`, component composition
- [feature-arch](.agents/skills/feature-arch/): `thongdn-it/react-agent-skills`, feature organization
- [tdd](.agents/skills/tdd/): `thongdn-it/react-agent-skills`, test first workflow

Also installed but not core to this stack: `nextjs`, `nuqs`, the wider `tanstack-*` family, and remix-run workflow helpers (`create-pr`, `fix-bug`, `finish-line`, `implement-rfc`, `prepare-release-notes`, `release-react-router`, `sc-summary`, `agentic-workflows`).

MCP servers: github-mcp-server (recommended, connect in your MCP settings), `@playwright/mcp` (recommended, for `/check verify` UI driving).

## Context files

- [MEMORY.md](MEMORY.md) — UI porting memory: Stitch mockup conventions, theme system, preview routes, env gotchas. Read before porting any screen.

<!-- Nested AGENTS.md files are listed here as they are created -->

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
