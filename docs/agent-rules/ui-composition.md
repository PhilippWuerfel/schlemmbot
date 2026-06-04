# UI Composition

Composable primitives over configurable monolithic components. Works with shadcn-svelte primitives; see [`shadcn-svelte.md`](./shadcn-svelte.md).

## Core principle

Each component should have one clear responsibility. Users compose small components to achieve desired behavior instead of passing many configuration props to one large component.

## Guidelines

### Single responsibility

- One clear responsibility per component.
- Avoid components that change behavior based on many boolean or mode props.
- Prefer explicit composition over implicit behavior.

### Explicit composition

- Make composition visible in markup.
- Avoid hidden or automatic composition the user cannot control.

### Snippet-based customization

Use snippets for content and layout customization instead of complex configuration objects.

```svelte
<!-- BAD: monolithic recipe list with many flags -->
<RecipeList
  {recipes}
  sortable={true}
  filterable={true}
  paginated={true}
/>
```

```svelte
<!-- GOOD: composable pieces with shadcn primitives -->
<Card>
  {#snippet header()}
    <RecipeSearch bind:query={searchQuery} />
  {/snippet}

  {#snippet body()}
    {#each filtered as recipe (recipe.id)}
      <RecipeRow {recipe} onclick={() => onSelect(recipe)} />
    {/each}
  {/snippet}
</Card>
```

## Implementation strategy

1. Identify the core responsibility of each component.
2. Extract conditional or configurable behavior into separate components.
3. Use snippets for content customization instead of complex prop configurations.
4. Document composition patterns for common scenarios.

## Page vs. component split

- A `+page.svelte` is a **composition file**: reads `data` / `form`, wires state, renders components. Keep it short.
- Domain logic (formatting, derivations, filters) lives in `.svelte.ts` modules or `src/lib/<feature>/` helpers.
- Push components down the tree until a second consumer appears; don't pre-emptively promote to `src/lib/components/`. See [`frontend-architecture.md`](./frontend-architecture.md).

## Done criteria

- New UI favors composable pieces over large configurable components.
- Snippets are used for customizable regions.
- Page files stay thin; domain logic lives outside the template.
