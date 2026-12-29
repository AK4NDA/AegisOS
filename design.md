# AegisOS design.md

Visual source of truth for `/develop` UI work. Art direction and rules live here; token VALUES live in `src/styles/tokens.css` (runtime CSS variables, dark default with a `.light` class override) surfaced through Tailwind v4 `@theme` in `src/index.css`. Spec: `docs/specs/0002-design-system-ui-foundation/`.

## Character

Tactical Obsidian: a dark, engineered command OS for classified document work. Obsidian surfaces with a subtle green tint, sage green accents, crimson reserved for locked and destructive states. Sharp 2px mechanical corners, hairline borders instead of shadows, mono type for anything operational (clearance, hashes, timestamps, sizes). Voice is authoritative, clinical, concise: `Clearance`, `Dossier`, `Redacted`, `Purge`, `Audit Log`.

## Build mandate

Every screen is a full product surface, never a bare widget. Compose brand, real operational copy, considered layout, and all states (empty, loading, error) before integrating. Color is never the only signal: classification always renders as a labeled stamp.

## Tokens (values in tokens.css / @theme)

- **Color**: semantic roles only (`primary`, `surface-container*`, `on-surface*`, `outline*`, `error|warning|success(-container)`). Never raw hex in components.
- **Classification**: five levels, accent + ink pairs per theme (`level-1` UNCLASSIFIED through `level-5` TOP SECRET). Render only through `ClassificationStamp` / `classificationFor`.
- **Type**: Space Grotesk (display/headline/title), Commissioner (body/label), Space Mono (codes, stamps, timestamps). `tabular-nums` for numeric readouts. Styles: `text-display-lg`, `text-headline-*`, `text-title-*`, `text-body-*`, `text-label-*`, `text-mono-*`.
- **Spacing**: 4px grid via `gutter-xs..xl`, `section`, `page-margin`.
- **Radius**: `rounded-sm`/`rounded` = 2px (controls), `rounded-md` = 4px (cards, stamps, overlays), `rounded-lg` = 6px, `rounded-full` for dots/avatars.
- **Motion**: `duration-100 ease-state` for state changes, `animate-modal-in/out` and `animate-drawer-in/out-*` for surfaces; `prefers-reduced-motion` collapses all motion globally.
- **Focus**: global `:focus-visible` ring = 2px `primary`, 2px offset.

## Components (`src/components/ui/`)

One file per component, named exports, cva variants, `className` last for overrides, `asChild` where Radix composition needs it. Barrel: `src/components/ui/index.ts`.

| Component             | Variants                                                                       |
| --------------------- | ------------------------------------------------------------------------------ |
| Button                | size sm/md/lg · tone primary/secondary/ghost/destructive                       |
| IconButton            | size sm/md · tone primary/secondary/ghost · requires `aria-label`              |
| Input, Textarea       | size sm/md · `aria-invalid` for errors                                         |
| Select (Radix)        | trigger/content/item compound                                                  |
| Checkbox (Radix)      | checked/indeterminate                                                          |
| Badge                 | size sm/md · tone neutral/success/warning/error                                |
| ClassificationStamp   | size sm/md · `level` prop drives color                                         |
| Card                  | container + hairline border                                                    |
| Table                 | Table/Header/Body/Row/Head/Cell compound, horizontal scroll wrapper            |
| Tabs (Radix)          | list/trigger/content compound                                                  |
| Skeleton              | pulse placeholder                                                              |
| EmptyState            | icon/title/description/action                                                  |
| ErrorBanner           | `role="alert"`, error tokens                                                   |
| FormField             | label/hint/error wiring via `htmlFor`/`useId`                                  |
| Modal (Radix Dialog)  | size sm/md/lg · title/description · Body/Footer slots                          |
| Drawer (Radix Dialog) | side left/right · title · Body/Footer slots                                    |
| Toast                 | `ToastProvider` + `useToast()` · tone info/success/warning/error · live region |
| Tooltip (Radix)       | requires `TooltipProvider`                                                     |
| DropdownMenu (Radix)  | compound items/label/separator                                                 |

## Composition rules

- Feature components compose `ui/` primitives and tokens; never restyle internals or reach past the barrel.
- Overlays use compound slots (`ModalContent` + `ModalBody` + `ModalFooter`), not prop drilling.
- All user facing copy comes from `src/strings.ts` (flat dot keys, feature prefixes); component-local one off copy is allowed, shared copy is not.
- Icons: Lucide React only, sized from spacing tokens, `aria-hidden` when decorative.

## Voice & content

Title Case for window headers and folder names. UPPERCASE mono for classification stamps. Sentence case for descriptions and empty states. Verb-led action labels (`Create Document`, `Purge Permanently`). Timestamps ISO UTC, sizes exact (`2.4 MB`), both `tabular-nums`.

## Gallery

Dev only route `/__gallery` (`src/routes/gallery.tsx`, gated on `import.meta.env.DEV`) renders every token, component, and all five classification levels, plus a local light theme preview toggle. It is the render target for `/check verify` and the axe accessibility check.

## Do's and Don'ts

- Do use semantic token utilities (`bg-surface-container`, `text-on-surface-variant`).
- Do keep focus visible on every interactive element.
- Do give icon only controls an `aria-label`.
- Don't use raw hex, raw px spacing, or Tailwind palette colors (`red-500`, `slate-200`) in components.
- Don't signal state with color alone.
- Don't animate decoratively; motion communicates state changes only.
