# 0002 rationale: design system and UI foundation

## Context

The AegisOS vault frontend is a classified document platform: three roles, five clearance levels, MFA, step up downloads, admin and auditor surfaces. Before any screen can be built, the project needs one visual language, one component vocabulary, and one place for copy. The Tactical Obsidian design system doc (`stitch_secure_os_document_platform/aegisos_design_system.md`) already fixes the palette, type scale, spacing grid, and component inventory; the Stitch mockups show how screens compose them. What is not decided is the tooling that carries those tokens into React: how tokens are defined, which component library style to copy from, how variants are expressed, how dark and light themes switch, how copy is organized, and how the result gets verified.

The product is security sensitive. That rules out anything that phones home at runtime: fonts must be self hosted, styling must produce no third party requests, and accessibility (WCAG AA, keyboard operation, reduced motion) is a compliance expectation, not a nicety. The engineer confirmed: dark primary with a complete light token set, the full core component set for all screens, a dedicated 5 level classification badge, and an i18n style strings module.

## Options considered

### Option 1: Tailwind v4 tokens plus shadcn style Radix primitives, Lucide icons, Fontsource fonts, class based dark theming

Tailwind CSS v4 configured through its Vite plugin, with tokens declared once as CSS custom properties and surfaced through `@theme`. Components follow the shadcn/ui pattern: accessible Radix primitives copied into `src/components/ui/`, styled with cva variants and a `cn()` class merger. Icons from Lucide React, fonts from Fontsource packages, dark theme via the `dark` class defaulting to dark with a full light token set.

**Pros**:

- One token source drives every utility; the Tactical Obsidian palette maps cleanly onto `@theme` custom properties.
- Radix gives keyboard navigation, focus trapping, and ARIA behavior for free; shadcn style keeps the styling ours.
- The pattern is the most documented component approach in the React ecosystem; every installed skill (tailwind, shadcn, ui-design) assumes it.
- Class based dark theming is the Tailwind standard and leaves room for a future toggle without a rewrite.

**Cons**:

- Copied components mean we own maintenance; upstream Radix or styling improvements do not arrive automatically.
- Dependency weight is real (Radix packages per primitive, plus cva, clsx, tailwind merge, lucide).

### Option 2: CSS modules or vanilla CSS with a small custom component kit

Hand write components with CSS modules, no utility framework, no Radix.

**Pros**:

- Smallest dependency surface, total styling control, no framework lock in.
- Easier to reason about for a tiny team.

**Cons**:

- Reimplementing accessible modal, dropdown, select, and tooltip behavior is exactly the hard, dangerous work Radix already solved.
- Tokens, variants, dark mode, and responsive behavior must be hand rolled and kept consistent across 19 features.
- Every installed skill and convention in the repo assumes Tailwind style utilities; this option fights the toolchain.

### Option 3: A packaged component library (MUI, Mantine, Chakra, or similar)

Install a batteries included library and theme it.

**Pros**:

- Fastest path to a working component set; mature docs and large communities.
- Accessibility largely solved inside the library.

**Cons**:

- Theming to Tactical Obsidian means overriding deep internals; the distinctive classification stamp and obsidian surfaces fight the library's design language.
- Runtime weight and API lock in; several libraries ship their own styling runtime that conflicts with CSP friendly bundling goals.
- The design doc's component inventory is specific; a generic library gives components we then restyle anyway.

### Option 4: CSS in JS (styled components, Emotion)

Component scoped styles written in JavaScript.

**Pros**:

- Dynamic styling co located with components.
- Good TypeScript support.

**Cons**:

- Runtime styling cost and bundle weight; harder CSP story than static CSS.
- Another paradigm on top of React that none of the project skills cover.
- Theming across dark and light is more awkward than token driven utilities.

## Rationale

The deciding forces are consistency across 19 upcoming features, accessibility done correctly, and a security posture that forbids runtime third party requests. Option 1 is the only option where tokens are declared once and every component inherits them, where accessibility primitives come from Radix rather than our own hands, and where the entire stack is already the assumed convention in every installed React skill. Option 2 fails the accessibility and consistency bars at this scope; Option 3 fights the design language and adds runtime weight; Option 4 adds a paradigm with no project support. The engineer's picks (Tailwind v4, shadcn style, Lucide, Fontsource, class dark default) all point the same direction, so the decision records them as fixed requirements rather than relitigating them.

Two honest costs are accepted: copied components mean we maintain our own primitives, mitigated by keeping the set small and documented in `design.md`; and two token sets double the token surface, mitigated by generating light tokens from the same structure as dark so drift is visible in review.

## References

None. The engineer chose no references; reasoning is grounded in the project sources named inline (`aegisos_design_system.md`, the installed skills, the product spec).
