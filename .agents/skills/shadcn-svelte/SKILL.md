---
name: shadcn-svelte
description: >-
  Add and compose shadcn-svelte UI primitives in this repo. Use for shadcn,
  shadcn-svelte, components.json, add button/card/badge, nova style, CLI install,
  $lib/components/ui, cn utility, or when building forms and layout with the
  design system. Read docs/agent-rules/shadcn-svelte.md for project rules.
---

# shadcn-svelte (phd)

Project rules live in [`docs/agent-rules/shadcn-svelte.md`](../../../docs/agent-rules/shadcn-svelte.md). UI composition: [`docs/agent-rules/ui-composition.md`](../../../docs/agent-rules/ui-composition.md).

## Package manager

Use **bun** only:

- `bunx shadcn-svelte@latest add -y <component>`
- Never `npx`, `npm`, or `pnpm`.

## Project config

- Registry config: [`components.json`](../../../components.json) at repo root
- Style: **nova** (default shadcn-svelte preset for this repo)
- Base color: **neutral**
- Global CSS: `src/routes/layout.css`
- Primitives: `src/lib/components/ui/` (vendored — prefer CLI over hand-edits)
- `cn()` and types: `src/lib/utils.ts`
- Feature wrappers: `src/lib/components/<feature>/` (e.g. `recipes/RecipeCard.svelte`)

## Add components

```bash
bunx shadcn-svelte@latest add -y card button badge
```

Use `-o` to overwrite when refreshing from registry.

## Import pattern (Svelte 5)

```svelte
<script lang="ts">
  import { Button } from '$lib/components/ui/button/index.js';
  import * as Card from '$lib/components/ui/card/index.js';
</script>
```

## Do not

- Edit `src/lib/components/ui/*` for one-off feature styling — compose in feature components.
- Import server modules (`$lib/server/*`) from `.svelte` files.
- Mix unrelated design systems on the same flow without reason.

## Done criteria

- New UI uses existing primitives before bespoke markup.
- `components.json` and `layout.css` stay aligned with CLI/registry updates.
- `bun run check` passes after component adds.
