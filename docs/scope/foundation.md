# Scope: Foundation

The ground every later slice stands on: project conventions, the visual language from the Stitch mockups, and the API plumbing every screen shares.

## Features

### 1. Coding standards & tooling · done

Capture conventions and install lint, format, and verification tooling on the real Vite scaffold so every later slice builds on enforced standards.
**Done when:** root `AGENTS.md` reflects the real stack and commands, and lint plus typecheck run clean.

- [x] Capture conventions + tooling choices: `/audit`
- [x] Install the tooling: `/develop coding standards & tooling`
- [x] Verify it: `/check verify coding standards & tooling`
- [ ] Test it: `/test coding standards & tooling` (skipped)
- [ ] Review it: `/check review coding standards & tooling` (skipped)
- [ ] Document it: `/document` (skipped)

### 2. Design system & UI foundation · done

Translate the Tactical Obsidian design system and the Stitch mockups into tokens, the classification badge, and base components every screen reuses.
**Done when:** `design.md` covers color, type, spacing, and core components; the classification badge renders label plus color from one source; base components handle focus and keyboard.

- [x] Design it (spec): `/architect design system & UI foundation`
- [x] Build it: `/develop design system & UI foundation`
  - [x] Tokens, fonts, and plumbing: Tailwind v4 theme, tokens.css dark plus light, `cn()`, classification map, strings module (AC-1, AC-2, AC-3, AC-6, AC-8)
  - [x] Core primitives: button, icon button, input, textarea, select, checkbox, badge, classification stamp, card, table, tabs, skeleton, empty state, error banner, form field (AC-3, AC-4)
  - [x] Overlays and feedback: modal, drawer, toast, tooltip, dropdown menu with focus trap, focus ring, keyboard support (AC-4, AC-7)
  - [x] Gallery route at `/__gallery`, `design.md`, axe accessibility check (AC-5, AC-7, AC-9)
- [x] Verify it: `/check verify design system & UI foundation`
- [ ] Test it: `/test design system & UI foundation` (skipped)
- [ ] Review it (fresh model): `/check review design system & UI foundation` (skipped)
- [x] Document it: `/document design system & UI foundation`

spec [0002](../specs/0002-design-system-ui-foundation/index.md) · code in src/components/ui, src/routes/gallery.tsx, src/styles, design.md

### 3. API client, session & error handling · in-progress

The single HTTP layer: credentials, JSON and multipart and blob handling, typed errors, the global interceptors from spec section 6.1, `/me` bootstrap, and the `can` / `clearanceAtLeast` gating helpers.
**Done when:** every screen can call the API through one client; 401, 403 enrollment, 429 lockout and rate limit, 413/415, 422, and 500 integrity errors route to the right UI state; gating helpers match spec sections 2 and 4.2.

- [x] Design it (spec): `/architect api client, session & error handling`
- [x] Build it: `/develop api client, session & error handling`
  - [x] Plumbing: install router and query deps, env config with startup validation, fetch wrapper and `ApiError` (AC-1, AC-2)
  - [x] Error routing: status plus reason action map, session clearing, navigation, lockout and integrity handling, 422 field helper (AC-3)
  - [x] Session and auth: typed `/v1/auth` endpoints, `/me` bootstrap, step up grant holder (AC-4, AC-5, AC-7)
  - [x] Gating, providers and tests: `can()` and `clearanceAtLeast()`, QueryClient and router wiring, error boundary, Vitest and MSW coverage (AC-6, AC-8, AC-9, AC-10)
- [x] Verify it: `/check verify api client, session & error handling`
- [x] Test it: `/test api client, session & error handling`
- [ ] Review it (fresh model): `/check review api client, session & error handling`
- [ ] Document it: `/document api client, session & error handling`

spec [0003](../specs/0003-api-client-session-error-handling/index.md) · code in src/infrastructure/api, src/infrastructure/session.ts, src/domain/gating.ts, src/presentation, src/routes
