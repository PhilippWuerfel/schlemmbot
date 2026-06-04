# shadcn-svelte

UI primitives come from [shadcn-svelte](https://www.shadcn-svelte.com/). Treat generated files under `src/lib/components/ui/` as vendored: prefer updating via the CLI over hand-editing.

## Required Outcomes

- new UI uses existing shadcn primitives before bespoke markup
- app-specific composition lives outside `components/ui/`
- styling stays consistent with the project's Tailwind and design tokens

## Installation and updates

- use the shadcn-svelte CLI with `bunx` (never `npx`) when adding components
- record new primitives in project docs or PR description when the set changes materially
- do not copy-paste partial primitives; install the full component via CLI

## Composition rules

- wrap shadcn primitives in feature components under `src/lib/components/` or feature folders
- use snippets for customizable regions; see [`ui-composition.md`](./ui-composition.md)
- avoid monolithic pages that inline dozens of primitive props — extract `RecipeCard`, `IngredientRow`, etc.

## Forms and accessibility

- prefer shadcn form patterns (Label, Input, Button) for recipe and auth forms
- keep validation schemas in `src/lib/schemas/` shared with server handlers
- preserve focus management and ARIA attributes from upstream primitives; do not strip them for styling

## Don't

- don't edit `components/ui/*` for one-off feature hacks — compose upstream or fork via CLI
- don't mix unrelated design systems (raw HTML forms next to shadcn forms on the same flow without reason)
- don't bypass server validation because a client form "looks valid"

## Done Criteria

- new screens compose shadcn primitives with feature-level wrappers
- `components/ui/` changes trace to CLI adds, not drive-by edits
- composition follows [`ui-composition.md`](./ui-composition.md) and [`frontend-architecture.md`](./frontend-architecture.md)
