# Verify: coding standards & tooling · updated 2026-12-29

_Steps derived from the scope Done when line (no spec exists for this feature). `/check verify` runs these; `/test` locks the durable ones._

## Commands

- [x] `pnpm lint` → exits clean, no warnings → Done when
- [x] `pnpm format:check` → all matched files correctly formatted → Done when
- [x] `pnpm typecheck` → `tsc -b` clean with `strict: true` in both tsconfigs → Done when
- [x] `pnpm test` → vitest exits 0 → Done when
- [x] `pnpm build` → production build succeeds → Done when
- [x] `git commit` (any small change) → `.husky/pre-commit` runs lint + format:check + typecheck and blocks on failure → Done when

## Acceptance-criteria coverage

- Done when (AGENTS.md reflects stack and commands; lint and typecheck run clean) → covered by the lint, typecheck, and commit steps above.
