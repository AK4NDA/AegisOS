# Verify: design system & UI foundation

Runtime proof for spec 0002. Run `pnpm dev`, open `http://localhost:5173/__gallery` (dev only; absent from production builds).

## Steps

1. `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build` all exit 0. The vitest run includes the axe check on the gallery (`src/routes/gallery.a11y.test.tsx`) with zero violations. (AC-4, AC-7)
2. Open `/__gallery`: all 10 sections render — classification stamps for levels 1 to 5 plus the out of range fallback (renders UNCLASSIFIED), badges, color/type/spacing/radius token sections, buttons, form controls, feedback, overlays, tabs and table, cards. (AC-1, AC-2, AC-4, AC-5)
3. Classification: each stamp shows its label text (UNCLASSIFIED, RESTRICTED, CONFIDENTIAL, SECRET, TOP SECRET) in its level color; `level={99}` falls back to UNCLASSIFIED styling. Level drives color only through `src/lib/classification.ts`. (AC-3)
4. Copy: search `src/components/` for hardcoded user facing strings; all shared copy resolves through `src/strings.ts` keys. (AC-6)
5. Theme: page loads dark (obsidian `#0F1412`); the gallery's theme toggle flips to the light token set and back; both sets are complete (no missing surface or status color). (AC-2)
6. Fonts: computed `font-family` on body is Commissioner; headings resolve Space Grotesk; stamps and metadata resolve Space Mono; network tab shows only local `woff2` assets, no font CDN requests. (AC-1, AC-8)
7. Keyboard: tab through the gallery — every control reachable, focus ring visible (2px primary, 2px offset); open the modal and confirm focus is trapped and Escape closes it; open select, dropdown, tooltip, drawer and confirm keyboard operation. (AC-4, AC-7)
8. Reduced motion: with `prefers-reduced-motion` emulated, modal/drawer/toast transitions are effectively instant. (AC-7)
9. `design.md` at repo root documents color, type, spacing, components, voice, and do/don't rules matching what the gallery renders. (AC-9)

## Value sourcing rows

- Classification label text → comes from `strings.ts` `classification.levelN` keys via `classificationFor()`; change a key and the stamp label changes.
- Classification color per level → `classes` string in `src/lib/classification.ts` per level; verify each of the 5 renders its own accent border/text/tint.
- Theme → `dark` default on `:root`, `.light` class overrides; toggle in gallery flips `documentElement`.
- Component copy → `src/strings.ts`; e.g. `common.close` labels every modal close button.
