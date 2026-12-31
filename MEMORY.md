# UI Memory — Stitch → React ports

Hard-won context for converting `stitch_secure_os_document_platform/*/code.html`
mockups into React. Read this before porting any screen so we don't re-derive
or regress decisions.

## Source of truth

- Designs live in `stitch_secure_os_document_platform/<screen>/code.html` +
  `screen.png`. **`code.html` is canonical** — its embedded Tailwind config and
  markup define the exact palette, fonts, spacing, and classes. `screen.png` is
  for visual diffing only.
- `stitch_secure_os_document_platform/aegisos_design_system.md` documents the
  dark theme prose (colors/typography/layout/motion).
- Port **strictly**: same layout, copy, classes→token utilities, interactions.
  Do not invent colors, spacing, or themes.

## Theme system (do not regress)

- `src/styles/tokens.css` is the single token file. Dark palette is the
  `@theme` default (Tactical Obsidian). Light palette lives in the
  `html.light { --color-*: … }` override block — values extracted verbatim from
  the light mockups' Tailwind config (warm sand: `surface #F2EAE0`,
  `surface-container #FCF9F5`, `on-surface #1C140D`, `outline-variant #BFB097`).
- Dark is the default everywhere. `src/infrastructure/theme.ts` persists the
  choice in `localStorage["aegisos-theme"]` and toggles `html.light`;
  `index.html` has an inline pre-paint script to avoid theme flash.
- `src/presentation/theme.tsx` exports `useTheme()` and `ThemeToggle` (Sun/Moon
  button). The toggle is mounted in `AuthFrame`, the vault taskbar, and
  `AppShell` — keep it on every screen's chrome.
- Utilities resolve `var(--color-*)` at the element, so the class swap retints
  everything. **Never hardcode hex/rgba in components** — use tokens. The only
  exception is `.glow-auth` / `.glow-desktop` in `index.css`, which use
  `color-mix` with `var(--color-primary)`/`var(--color-success)`.
- Fonts: `font-title` is **Commissioner** (not Space Grotesk) in both themes —
  matches every mockup config.
- Classification badges use semantic tokens (`success-container`,
  `warning-container`, `tertiary-container`…), not `--level-*` vars.

## Porting conventions

- Material Symbols icons → `lucide-react` equivalents.
- Native `<dialog>` → Radix `Dialog` primitives (project modal pattern).
- Split screens into a pure presentational export + a session-wired export
  (e.g. `VaultDesktop` / `VaultDesktopSession`) so previews don't hit `/v1`.
- Mock seed data lives in the route file until the backend slice wires real
  endpoints.

## Dev preview routes (no backend needed)

Dev-only routes exist so every screen can be inspected in a browser:

| URL          | Screen                                               |
| ------------ | ---------------------------------------------------- |
| `/__login`   | Boot login                                           |
| `/__mfa`     | MFA challenge (seeds fake pending token)             |
| `/__enroll`  | MFA enroll (mock `MfaEnrollStart` via `previewData`) |
| `/__vault`   | OS-desktop vault                                     |
| `/__gallery` | Component gallery                                    |

Pattern: routes are added in `src/presentation/app.tsx` under
`import.meta.env.DEV` only; preview wrappers live in `src/routes/previews.tsx`.
Submitting forms on previews fails by design (fake tokens) — they are for UI
inspection only. Add a `__` route for every new ported screen.

## Environment gotchas

- `pnpm`/`node` are not on PATH in fresh shells — use
  `export PATH="$HOME/.local/node/bin:$PATH"` (Node v26, pnpm via corepack).
- Vite dev server proxies `/v1` → `VITE_BACKEND_ORIGIN` (default
  `http://127.0.0.1:8000`, see `vite.config.ts`). `pnpm dev` targets localhost;
  `pnpm dev:lan` (`--mode lan`) loads `.env.lan` which points at
  `http://192.168.159.129:8000`. To use another backend, set
  `VITE_BACKEND_ORIGIN` in `.env.local` or pass `--mode <name>` with a matching
  `.env.<name>` file (all gitignored). Unauthenticated API calls 401 and the
  global error handler redirects to `/login` — that's why preview routes
  bypass the session.
- Verify with: `pnpm typecheck`, `pnpm lint`, `pnpm format`,
  `./node_modules/.bin/vitest run`, `pnpm build`.
- jsdom lacks `ResizeObserver` — stub it in component tests (see
  `src/routes/vault.test.tsx`).

## Ported so far

- Vault desktop (`aegisos_document_vault` dark) → `src/routes/vault.tsx`
- Auth screens (clearance gate, MFA challenge, MFA enroll) →
  `src/presentation/auth/` + `src/routes/auth.tsx`

## Remaining Stitch screens (22 total)

Vault theme variants (light/warm_sand/cobalt_slate/midnight_emerald/mobile —
likely superseded by the single dark+light theme), documents_by_classification,
shared_with_me, document_detail_owner/shared, document_not_found_or_no_access,
upload_document, administrator_users, alerts_admin_auditor,
auditor_audit_log, my_account_administrator/officer,
classified_document_authorization.

## Git preferences

- Do NOT add the Devin trailer or Co-Authored-By line to commits.
