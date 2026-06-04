# shadcn-svelte in phd

This app uses [shadcn-svelte](https://www.shadcn-svelte.com/) with the **nova** style and **neutral** base color (default preset for new components in this repo).

## Configuration

| Item | Location |
|------|----------|
| CLI config | `components.json` |
| Theme tokens | `src/routes/layout.css` |
| `cn()` helper | `src/lib/utils.ts` |
| UI primitives | `src/lib/components/ui/` |
| Agent skill | `.agents/skills/shadcn-svelte/SKILL.md` |

Implementation rules: [`docs/agent-rules/shadcn-svelte.md`](../agent-rules/shadcn-svelte.md).

## Adding a component

```bash
bunx shadcn-svelte@latest add -y input label
```

Wrap primitives in feature components under `src/lib/components/` — do not customize vendored files for a single screen.

## Example composition

`src/lib/components/recipes/RecipeCard.svelte` composes `card` and `badge` for the home recipe list.
