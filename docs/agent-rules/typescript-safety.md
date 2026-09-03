# TypeScript Safety

Type-boundary policy for this repository. Especially important with Prisma 8 contract types, Zod validation, and SvelteKit `PageProps`.

## No unsafe `as unknown as X` casts

`as X` is a type assertion: no runtime check. Casting through `unknown` (`value as unknown as X`) disables the overlap check entirely.

**Treat `as unknown as X` as a code smell.** Default to fixing the underlying type.

## Common root causes and fixes

### 1. SvelteKit page data

Forbidden pattern — use `PageProps` / `LayoutProps` from `./$types`, never `page.data.x as unknown as Y`.

```svelte
<!-- BAD -->
const recipes = $derived(page.data.recipes as unknown as Recipe[]);

<!-- GOOD -->
<script lang="ts">
  import type { PageProps } from './$types';
  let { data }: PageProps = $props();
  const recipes = $derived(data.recipes);
</script>
```

If the loader return type is too loose, fix the loader: parse with Zod and return the inferred type.

### 2. Remote function / API input

Validate at the boundary with Zod (or equivalent). Let inferred types flow to handlers and callers.

```ts
// GOOD — schema at boundary
const CreateRecipeSchema = z.object({ title: z.string().min(1) });
type CreateRecipeInput = z.infer<typeof CreateRecipeSchema>;

export async function createRecipe(input: CreateRecipeInput) {
  const parsed = CreateRecipeSchema.parse(input);
  // ...
}
```

### 3. Prisma 8 contract types

Use generated contract types from `contract:emit`. Commit `contract.json` and `contract.d.ts`; do not hand-write table row types that duplicate the contract.

- Import model types from the emitted contract module.
- If JSON or polymorphic fields need narrowing, parse with Zod at the boundary and expose a typed helper — one place to audit.

### 4. Test mocks

Allowed in test files when mocking partial implementations of large interfaces. Always add a `// reason: test mock` comment.

```ts
// reason: test mock for SvelteKit RequestEvent
const event = { request: req, locals } as unknown as Parameters<typeof PUT>[0];
```

## Allowed exceptions checklist

You may use `as unknown as X` only if **all** of the following hold:

1. There is no available type-system fix (generics, schema parse, narrower loader return).
2. The cast lives inside a single typed helper, or in a test file.
3. There is a `// reason: ...` comment explaining why the type system cannot express it.

## Don't

- Don't use `as unknown as X` to silence an error you don't understand — fix the source type.
- Don't repeat the same cast across many call sites — extract a helper.
- Don't cast `page.data` — use `PageProps`.
- Don't cast component props — fix the component's prop type.

## Done criteria

- Loaders and remote functions return types that flow to consumers without manual casts.
- Any unavoidable cast is isolated in one helper or test with a `reason` comment.
