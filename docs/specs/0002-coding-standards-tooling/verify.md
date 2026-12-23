# Verify: coding standards & tooling · no spec · updated 2026-12-23

_Steps derived from the scope feature's `Done when`: root AGENTS.md reflects the real stack, and lint/format/pre commit run clean._

## Commands

- [ ] `cd frontend && pnpm lint` → exits clean, no errors → AC-1
- [ ] `cd frontend && pnpm typecheck` → `tsc -b` passes with no errors → AC-1
- [ ] `cd frontend && pnpm test` → Vitest suite runs and passes → AC-2
- [ ] `cd frontend && pnpm build` → produces `dist/` output → AC-2
- [ ] `cd frontend && pnpm exec biome check .` → no unformatted or unlinted files remain → AC-1
- [ ] make a test commit touching a frontend file → pre-commit hook runs lint-staged and typecheck before the commit lands → AC-3
- [ ] root `AGENTS.md` and `CLAUDE.md` exist and describe the real stack (Vite, React, TS, Tailwind, TanStack, Biome, Vitest, Playwright) → AC-4

## Acceptance-criteria coverage

- AC-1 lint/format run clean → steps 1, 2, 5
- AC-2 tests and build run → steps 3, 4
- AC-3 pre commit enforcement works → step 6
- AC-4 AGENTS.md reflects the real stack → step 7
