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

### 2. Design system & UI foundation · needs a decision

Translate the Tactical Obsidian design system and the Stitch mockups into tokens, the classification badge, and base components every screen reuses.
**Done when:** `design.md` covers color, type, spacing, and core components; the classification badge renders label plus color from one source; base components handle focus and keyboard.

- [ ] Design it (spec): `/architect design system & UI foundation`

### 3. API client, session & error handling · needs a decision

The single HTTP layer: credentials, JSON and multipart and blob handling, typed errors, the global interceptors from spec section 6.1, `/me` bootstrap, and the `can` / `clearanceAtLeast` gating helpers.
**Done when:** every screen can call the API through one client; 401, 403 enrollment, 429 lockout and rate limit, 413/415, 422, and 500 integrity errors route to the right UI state; gating helpers match spec sections 2 and 4.2.

- [ ] Design it (spec): `/architect api client, session & error handling`
