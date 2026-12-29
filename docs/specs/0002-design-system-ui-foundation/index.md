# 0002. Design system and UI foundation

**Date**: 2026-12-29
**Status**: In Progress

## Summary

This spec sets the visual foundation every AegisOS screen will be built on: the Tactical Obsidian tokens from the design system doc, a Tailwind CSS v4 theme, self hosted fonts, and a core set of accessible components including the signature classification badge. It also ships a dev only gallery route so the whole system can be reviewed in one place. Nothing here talks to the API; it is the ground the auth and vault slices stand on.

## Requirements

**User stories**:

- As a feature developer, I want tokens, primitives, and conventions already decided so that every screen looks and behaves like one product.
- As an officer, I want classification always shown as a labeled stamp so that I can read a document's sensitivity at a glance without relying on color.
- As an auditor, I want WCAG AA contrast and keyboard operable components so that the system is usable by everyone.

**Acceptance criteria** (the contract, each criterion is IDed and independently checkable):

- **AC-1**: Design tokens cover the full Tactical Obsidian palette (every color role in `stitch_secure_os_document_platform/aegisos_design_system.md`), the type scale (Space Grotesk, Commissioner, Space Mono with the documented sizes and weights), the 4px spacing scale, the radius scale, and the motion durations.
- **AC-2**: Tailwind CSS v4 `@theme` exposes every token as a utility; dark theme is the default via the class strategy and a complete light token set exists.
- **AC-3**: A single classification module maps clearance 1 to 5 to label and color; the badge component renders all five levels with text always present and stamp styling, never color alone.
- **AC-4**: The core component set exists and works: button, icon button, input, select, textarea, checkbox, badge, modal, drawer, toast, tooltip, skeleton, empty state, error banner, card, tabs, dropdown menu, and form field wrapper. Each uses cva variants, visible focus, and keyboard operable behavior.
- **AC-5**: A dev only gallery route renders every component, token swatch, and classification stamp.
- **AC-6**: All user facing strings come from `src/strings.ts`; no component hardcodes copy.
- **AC-7**: The classification palette and core text meet WCAG AA contrast; motion respects `prefers-reduced-motion`.
- **AC-8**: The three fonts load through Fontsource packages bundled at build time; no external font requests.
- **AC-9**: `design.md` at the repo root documents color, type, spacing, and components as the visual source of truth for `/develop`.

## Decision

**Chosen option**: Option 1: Tailwind v4 tokens plus shadcn style Radix primitives, Lucide icons, Fontsource fonts, class based dark theming.

The design system is built as tokens first (CSS custom properties surfaced through Tailwind `@theme`), then a thin primitive layer of accessible Radix based components styled to Tactical Obsidian with cva variants, then feature components compose those primitives. User facing copy lives in one strings module. A dev only gallery route exercises everything.

**Implementation skills**: `tailwind` (`thongdn-it/react-agent-skills`, `.agents/skills/tailwind/`) · `shadcn` (`thongdn-it/react-agent-skills`, `.agents/skills/shadcn/`) · `react` (`thongdn-it/react-agent-skills`, `.agents/skills/react/`) · `typescript` (`thongdn-it/react-agent-skills`, `.agents/skills/typescript/`) · `ui-design` (`thongdn-it/react-agent-skills`, `.agents/skills/ui-design/`) · `web-design-guidelines` (`thongdn-it/react-agent-skills`, `.agents/skills/web-design-guidelines/`) · `vercel-react-best-practices` (`vercel-labs/react`, `.agents/skills/vercel-react-best-practices/`) · `vercel-composition-patterns` (`vercel-labs/react`, `.agents/skills/vercel-composition-patterns/`)

## Feature design

**Data model sketch**: none. The design system is static configuration: tokens are CSS custom properties, the classification map is a constant, components are functions of props. No persistence, no entities, no migrations.

**API surface**: no HTTP surface. The interface contract is component props and module locations:

| Surface                                                     | Kind           | Contract                                                                                                                                                                                                                                |
| ----------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/styles/tokens.css`                                     | tokens         | CSS custom properties for color, type, spacing, radius, motion; imported once by the app entry                                                                                                                                          |
| `src/index.css`                                             | Tailwind entry | `@import "tailwindcss"` plus `@theme` mapping tokens to utilities                                                                                                                                                                       |
| `src/lib/utils.ts`                                          | helper         | `cn()` merging tailwind classes (clsx + tailwind merge)                                                                                                                                                                                 |
| `src/lib/classification.ts`                                 | constant       | `CLASSIFICATION` map: level 1 to 5 to `{ label, hex, stampClass, badgeClass }`; the only place clearance is rendered. Levels and hues are fixed in this spec (see Feature design)                                                       |
| `src/strings.ts`                                            | strings        | flat dot notation keys with feature prefixes (e.g. `classification.level1`, `modal.close`, `validation.required`) so future i18n namespacing needs no refactor                                                                          |
| `src/components/ui/*`                                       | primitives     | one file per component; named exports (`export const Button`), optional barrel at `src/components/ui/index.ts`; props typed via cva `VariantProps`, `className` accepted last for overrides, `asChild` where Radix composition needs it |
| `src/routes/gallery.tsx` (or equivalent once routing lands) | dev page       | path `/__gallery`; renders every primitive and token; excluded from production builds via `import.meta.env.DEV` guard                                                                                                                   |
| `design.md`                                                 | doc            | color, type, spacing, component inventory, voice rules                                                                                                                                                                                  |

**Value sourcing**:

| Action                      | Value produced / displayed      | Source                                                                                                                                                                                             |
| --------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classification badge render | label text                      | `src/lib/classification.ts`: level 1 `UNCLASSIFIED`, 2 `RESTRICTED`, 3 `CONFIDENTIAL`, 4 `SECRET`, 5 `TOP SECRET` (product spec section 2 vocabulary, inlined here because the spec is gitignored) |
| Classification badge render | color and stamp style per level | same map; hues fixed in this spec: 1 slate `#94A3B8`, 2 green `#10B981`, 3 amber `#F59E0B`, 4 orange `#F97316`, 5 crimson `#D52022` (design system `tertiary`, the signature red)                  |
| Any component copy          | string value                    | `src/strings.ts` key                                                                                                                                                                               |
| Theme                       | dark or light token set         | `dark` class on root element, default dark                                                                                                                                                         |

**Token and mapping contract** (settles every value the build would otherwise invent):

- CSS custom property naming is semantic: `--color-{role}` and `--color-{role}-{variant}` (e.g. `--color-primary`, `--color-surface-container`), `--spacing-{name}`, `--radius-{name}`, `--duration-{name}`, `--font-{role}`. Tailwind `@theme` maps them to utilities of the same names.
- Spacing follows the 4px grid: `0`=0px, `px`=1px, `0.5`=2px, `1`=4px, `2`=8px, `3`=12px, `4`=16px, `6`=24px, `8`=32px. Radius: `sm`=2px, default=2px, `md`=4px, `lg`=6px, `full`=9999px. Motion: `duration-100` for hover/focus state changes, `duration-180` for modal/drawer enter, `duration-120` for exit.
- Fonts via Fontsource, Latin subset only: `@fontsource/space-grotesk` weights 400/600/700, `@fontsource/commissioner` weights 400/600, `@fontsource/space-mono` weight 400. No other subsets or weights.
- Focus ring on every interactive element: 2px `primary` outline, 2px offset, `focus-visible` only (never `:focus`), inheriting the control's radius.
- Classification stamp styling (the badge's signature look): 2px `outline-variant` border, `rounded-md` (4px), Space Mono uppercase label, `surface-container` background with `on-surface` text, text always present.
- Component variant axes, fixed per component so no builder invents them:

| Component                                                                              | Variant axes                                                       |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Button                                                                                 | `size: sm\|md\|lg`, `tone: primary\|secondary\|ghost\|destructive` |
| IconButton                                                                             | `size: sm\|md`, `tone: primary\|secondary\|ghost`                  |
| Input, Textarea, Select, Checkbox                                                      | `size: sm\|md`, `state` handled by native invalid/disabled styling |
| Badge                                                                                  | `size: sm\|md`, `tone: neutral\|success\|warning\|error`           |
| ClassificationStamp                                                                    | `size: sm\|md` only (level drives color, never a tone prop)        |
| Modal, Drawer                                                                          | `size: sm\|md\|lg` where applicable                                |
| Toast                                                                                  | `tone: info\|success\|warning\|error`                              |
| Tooltip, DropdownMenu, Tabs, Card, Table, Skeleton, EmptyState, ErrorBanner, FormField | no variant axes; fixed styling per design system                   |

- Components beyond the five in the design system doc (select, textarea, checkbox, tabs, skeleton, empty state, error banner, drawer, toast, tooltip, dropdown menu, form field) follow the design system's voice, spacing, and radius rules while using Radix behavior patterns; this is a deliberate extension, recorded here.
- Feature components compose primitives through compound composition (e.g. `Modal` exposes `Header`/`Body`/`Footer` slots) rather than prop drilling; one composition convention across the codebase.
- Light theme: the full light token set is generated from the same token structure as dark in `tokens.css`, and no toggle ships in this feature. The toggle is deferred to a later settings or hardening feature; both sets stay complete so later work cannot drift.
- Accessibility verification is concrete: automated axe checks on the gallery route in CI, plus a manual contrast spot check of the five classification hues on both surface tokens, documented in `design.md`.
- Compatibility is verified during build, not assumed: Tailwind v4 Vite plugin against Vite 8 rolldown, Radix primitives against React 19.3, and Fontsource `@font-face` output against the CSP strategy. If Tailwind's plugin fails under rolldown, fall back to the PostCSS plugin path and record it in the spec.

**Key invariants**:

- Clearance is never rendered as a raw integer; every surface goes through the classification module.
- Color is never the only signal: badges and stamps always carry text; status uses icon plus text where the product spec requires it.
- No component reaches outside `src/components/ui/` for styling decisions; feature components compose primitives and tokens, never restyle internals. Component level one off copy may live next to the component; shared copy lives in `src/strings.ts`.
- Light tokens are produced from the same structure as dark tokens (one source, two outputs), never hand duplicated.
- The gallery route never ships to production: gated on `import.meta.env.DEV` or removed from the production route table.
- Fonts are bundled assets only; no runtime request to a font CDN.

**Security model**: no user data, no auth surface. Relevant constraints inherited from the product spec: no third party requests that could leak usage (self hosted fonts satisfy this), WCAG AA contrast, and CSP friendly styling (no inline scripts; styles via bundled CSS only).

**Configuration required**:

- None at runtime. Build time only: Tailwind v4 Vite plugin and the Fontsource packages are dependencies, not env vars.

**Critical test scenarios** (each maps to an acceptance criterion in ## Requirements):

- Happy path: open the gallery route and see every component, token swatch, and all five classification stamps rendering correctly, verifies **AC-1**, **AC-2**, **AC-4**, **AC-5**
- Failure case: render the classification badge with an out of range level and confirm it falls back safely rather than rendering undefined, verifies **AC-3**
- Accessibility: tab through modal, dropdown, and select in the gallery; focus is trapped in the modal and visible on every control; `prefers-reduced-motion` removes transitions, verifies **AC-4**, **AC-7**

## Build plan

Ordered for a Tracer Bullet slice: tokens and plumbing first so every component lands on real ground, primitives in dependency order, gallery last so it exercises the finished set.

1. Install dependencies (Tailwind v4 and its Vite plugin verified against the rolldown build, Radix primitives needed by the inventory verified against React 19.3, cva, clsx, tailwind merge, lucide react, three Fontsource packages with the weights and subsets fixed above) and wire `src/index.css` plus `src/styles/tokens.css` with the full token set, dark and light generated from one structure, satisfies **AC-1**, **AC-2**, **AC-8**
2. Create `src/lib/utils.ts` (`cn()`), `src/lib/classification.ts` (the 5 level map with labels, hexes, and classes as fixed above), `src/strings.ts` with the dot notation key structure, satisfies **AC-3**, **AC-6**
3. Build primitive batch one: button, icon button, input, form field wrapper, badge, classification stamp, and textarea, with the fixed hues, variant axes, and stamp styling, satisfies **AC-3**, **AC-4**
4. Build primitive batch two: select, checkbox, tabs, card, table, skeleton, empty state, error banner, satisfies **AC-4**
5. Build overlay and feedback primitives: modal, drawer, toast, tooltip, dropdown menu, with focus trap, focus ring, and keyboard support, satisfies **AC-4**, **AC-7**
6. Add the dev only gallery route at `/__gallery` rendering every primitive, token, and classification level, satisfies **AC-5**
7. Write `design.md` at repo root, wire the axe accessibility check against the gallery route, and run the manual contrast spot check of the five hues on both surface tokens, satisfies **AC-7**, **AC-9**

## Consequences

**Positive**:

- Every later feature builds on one visual language; the 19 scope features stop reinventing buttons, badges, and modals.
- The classification stamp becomes a single source of truth, which the vault, search, audit, and admin surfaces all need.
- Self hosted fonts and utility first CSS keep the security posture (no third party requests) intact.
- The gallery route gives `/check verify` and reviewers one place to see the whole system.

**Negative / tradeoffs**:

- shadcn style means components are copied into the repo, not installed as a package: upstream fixes do not arrive automatically and we own every primitive.
- Tailwind v4 plus Radix adds real dependency weight before any screen exists.
- Maintaining two token sets (dark and light) doubles the token surface even though light ships unused.
- The strings module adds a lookup step to every label; copy changes touch one file instead of living next to components.

**Neutral**:

- Routing does not exist yet; the gallery route lands as a placeholder location that the auth slice's router will absorb or relocate.
- `design.md` becomes a maintained artifact; `/sync` keeps it honest as the system evolves.

## Follow-up

- [ ] When routing lands in the auth slice, relocate `/__gallery` under whatever dev guard the router supports
- [ ] Light theme toggle ships in a later settings or hardening feature; both token sets must stay complete until then
- [ ] Component primitives beyond the core set (data grid, command palette) get their own specs if a feature needs them

## Rationale

Reasoning and options: see rationale.md.
