# Responsive UI

Schlemmbot is web-only and ships to both **mobile-web** and **desktop-web** ([`../product/tech-stack.md`](../product/tech-stack.md)). Every UI change must work on a phone-sized viewport and a desktop viewport. Native apps are out of scope.

For component composition see [`ui-composition.md`](./ui-composition.md); for shadcn primitives see [`shadcn-svelte.md`](./shadcn-svelte.md); for route and layout placement see [`frontend-architecture.md`](./frontend-architecture.md).

## Required Outcomes

- new screens render and remain usable on a ~375px-wide viewport and a ~1280px-wide viewport
- no horizontal page scroll on mobile; primary actions reachable with one thumb
- interactive controls meet a 44×44px minimum touch target
- behavior degrades gracefully without hover and without precise pointers

## Mobile-first defaults

- **Write unprefixed Tailwind utilities for the mobile layout**, then add `sm:`, `md:`, `lg:` to scale up. Don't write desktop-first with `max-*` overrides.
- Use the [shadcn-svelte / Tailwind default breakpoints](https://tailwindcss.com/docs/responsive-design) (`sm` 640, `md` 768, `lg` 1024, `xl` 1280). Don't introduce custom breakpoints without a documented reason.
- Prefer fluid layout (`flex`, `grid`, `min-w-0`, `flex-wrap`) over fixed widths. Avoid `w-[NNNpx]` for layout containers.
- Tab shells (Recipes / Inventory / Cook / User per [`../product/roadmap.md`](../product/roadmap.md)) should adapt: e.g. bottom tab bar on mobile, top tabs or sidebar on `md+`. Pick one pattern per shell and keep it consistent.

## Touch and pointer

- Buttons, links, and icon-only controls: at least `h-11 w-11` (44px) hit area on touch viewports. shadcn `Button` default sizing meets this; verify when using `size="icon"` or custom heights.
- Don't put critical actions behind `hover:` or `group-hover:`-only reveals — hover doesn't exist on touch. Use focus-visible and persistent affordances.
- Don't rely on right-click, double-tap, or long-press for primary flows.
- Inputs: pair every `<Input>` with a real `<Label>`; use `inputmode` / `type` so mobile keyboards match (`email`, `numeric`, `decimal`, `search`).

## Layout pitfalls

- Long words and recipe titles: use `min-w-0` on flex children and `break-words` / `truncate` where overflow is expected. Single missing `min-w-0` is the most common cause of mobile horizontal scroll.
- Modals, sheets, and dropdowns: prefer shadcn `Sheet` (bottom-anchored) on mobile over `Dialog` for large content. Don't fix widths that exceed the viewport.
- Sticky bottom nav: respect iOS safe area with `pb-[env(safe-area-inset-bottom)]` and test that the last list item isn't covered.
- Images: always set width/height (or `aspect-*` + `object-cover`) to prevent layout shift; deferred until images land per roadmap.

## Accessibility lines that overlap with responsive

- Tap targets ≥ 44×44px (WCAG 2.5.5).
- Visible focus ring on every interactive element — don't `focus:outline-none` without a replacement.
- Text remains legible at 200% zoom; don't disable user scaling in `<meta name="viewport">`.

## Don't

- Don't ship a desktop layout and "fix mobile later" — mobile-first means mobile is the default branch, not a follow-up.
- Don't gate features behind hover, mouseover tooltips, or precise drag interactions on the primary flow.
- Don't introduce a CSS framework, breakpoint set, or container-query system parallel to Tailwind / shadcn.
- Don't hard-code device widths (`md:hidden` is fine; `@media (max-width: 414px)` for an iPhone-specific hack is not).

## Done Criteria

Before claiming a UI change is done:

1. Resize the browser (or use devtools device mode) to ~375px and ~1280px. Both render without horizontal scroll, overlapping text, or cropped controls.
2. Primary flow is operable by keyboard (Tab through, Enter to activate, visible focus).
3. Every new interactive control has a touch target ≥ 44px or composes a shadcn primitive that already meets it.
4. No `hover:`-only or pointer-precision-only path to a primary action.
5. If you couldn't actually run the app to verify the above, say so in the PR description rather than claiming it.

Related: [`ui-composition.md`](./ui-composition.md), [`shadcn-svelte.md`](./shadcn-svelte.md), [`frontend-architecture.md`](./frontend-architecture.md), [`../product/tech-stack.md`](../product/tech-stack.md).
