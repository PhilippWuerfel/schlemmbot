# Svelte 5 Conventions

Svelte 5 runes and SvelteKit patterns for this repository. For local-vs-external precedence, see [`svelte-standards.md`](./svelte-standards.md). For component composition, see [`ui-composition.md`](./ui-composition.md).

## Refactor when you touch a file

When editing a file that still uses legacy Svelte APIs, convert before committing:

| Legacy | Svelte 5 |
|--------|----------|
| `export let` | `$props()` |
| `$: …` | `$state` + `$derived` |
| `<slot />` | snippet + `{@render children?.()}` |
| `on:click` / `on:input` | `onclick` / `oninput` (lowercase, no colon) |
| `createEventDispatcher` | callback props (`onFoo`) or `$bindable` |
| `$app/stores` | `$app/state` |

## Props

Declare props via one destructuring from `$props()`. Prefer a named `interface Props`; inline type is fine for 1–2 props.

```ts
interface Props {
  label: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
}
let { label, disabled = false, onChange = () => {} }: Props = $props();
```

- Use `$bindable()` for props the parent may two-way bind (e.g. `open`, `value`).
- Provide defaults for optional props.
- Use `...restProps` when the component must pass through extra attributes.

## Snippets, not slots

Use snippets for component content. Import `Snippet` from `svelte` when typing:

```svelte
<script lang="ts">
  import type { Snippet } from 'svelte';
  interface Props { children?: Snippet }
  let { children }: Props = $props();
</script>

{@render children?.()}
```

- Required content: `{@render children()}`.
- Optional content: `{@render children?.()}`.
- Multiple content regions → named snippets passed as props.

## Callback and event naming

- **On DOM elements:** lowercase DOM event names — `onclick`, `oninput`, `onsubmit`.
- **On components:** `on` + PascalCase — `onClose`, `onSave`. Forward to DOM as lowercase when needed: `<button onclick={onClose}>`.

## Page and layout data (SvelteKit)

Always type `data` / `form` via `PageProps` / `LayoutProps` from `./$types`. Never read `page.data` with a manual cast.

```svelte
<script lang="ts">
  import type { PageProps } from './$types';
  let { data }: PageProps = $props();
  const recipes = $derived(data.recipes);
</script>
```

If the loader return type is too loose, fix the loader: parse with Zod and let the inferred return flow. See [`typescript-safety.md`](./typescript-safety.md).

## Avoid `$effect` for derived state

`$effect` should be avoided. Refactor existing uses into reactive alternatives. Exceptions need a comment explaining why.

| Instead of `$effect` | Use |
|----------------------|-----|
| Deriving a value from state | `$derived` or `$derived.by` |
| Reacting to prop changes | `$derived` binding |
| Transforming data | `$derived.by(() => { ... })` |
| Syncing two pieces of state | Restructure so one derives from the other |
| Running code on mount only | `onMount` |

### When `$effect` is appropriate

- Side effects that truly need to run in response to state changes (e.g. calling an external API, focusing a DOM element)
- Integrating with non-Svelte libraries that require imperative setup/teardown

```svelte
<!-- BAD: using $effect to derive a value -->
<script lang="ts">
  let count = $state(0);
  let doubled = $state(0);
  $effect(() => { doubled = count * 2; });
</script>

<!-- GOOD -->
<script lang="ts">
  let count = $state(0);
  let doubled = $derived(count * 2);
</script>
```

## Protected data in components

- Do not call `db` or Better Auth server APIs from `.svelte` or client-side `.svelte.ts` modules.
- Load and mutate protected data through server loaders, form actions, `+server.ts`, or remote functions. See [`sveltekit-boundaries.md`](./sveltekit-boundaries.md) and [`remote-functions.md`](./remote-functions.md).

## Done criteria

- Touched files use Svelte 5 runes and snippets.
- Page/layout data is typed via `PageProps` / `LayoutProps`.
- No `$effect` used for values that could be `$derived`.
- Protected data flows through server boundaries only.
