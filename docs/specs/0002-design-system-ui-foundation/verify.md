# Verify: design system & UI foundation · spec 0002 · verified 2026-12-29

_Runtime proof run against `pnpm dev` at `http://localhost:5173/__gallery` plus the command suite._

## Commands

- [x] `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build` → all exit 0; vitest includes the axe check on the gallery with zero violations → AC-4, AC-7

## UI / manual

- [x] `/__gallery` renders all 10 sections: classification, color tokens, typography, spacing/radius, buttons, form controls, feedback, overlays, tabs and table, cards → AC-1, AC-2, AC-4, AC-5
- [x] Classification stamps render all five labels as text (UNCLASSIFIED, RESTRICTED, CONFIDENTIAL, SECRET, TOP SECRET); the out of range stamp falls back to UNCLASSIFIED → AC-3
- [x] Grep of `src/components/ui/` shows no hardcoded user facing copy; shared strings resolve through `src/strings.ts` → AC-6
- [x] Page loads dark (`#0F1412`); gallery theme toggle flips `html.light` and the palette to the light set, toggle back restores dark → AC-2
- [x] Computed fonts: body Commissioner, headings Space Grotesk, stamps Space Mono; build emits only local latin `woff2` files, no font CDN requests → AC-1, AC-8
- [x] Keyboard: global `:focus-visible` ring rule present; modal opened by click traps focus (active element inside dialog) and Escape closes it → AC-4, AC-7
- [x] `prefers-reduced-motion` collapse rule present in the served stylesheet → AC-7
- [x] Contrast spot check in the live page: all five stamp inks measure 10.95:1 or better vs the dark surface and 6.52:1 or better vs the light surface → AC-7
- [x] `design.md` at repo root documents color, type, spacing, components, voice, and do/don't rules → AC-9

## Acceptance-criteria coverage

- AC-1 tokens (palette, type, spacing, radius, motion) → token sections render in gallery; commands green
- AC-2 Tailwind `@theme` + dark default + light set → theme toggle evidence above
- AC-3 classification module + stamp → label/color evidence above
- AC-4 component set with cva, focus, keyboard → gallery sections + keyboard checks
- AC-5 dev gallery route → `/__gallery` rendered; `import.meta.env.DEV` gate in `src/App.tsx`
- AC-6 strings module → grep clean
- AC-7 WCAG AA + reduced motion → axe zero violations, contrast ratios measured, motion rule present
- AC-8 self hosted fonts → latin woff2 only in build output
- AC-9 design.md → file exists and matches the gallery
