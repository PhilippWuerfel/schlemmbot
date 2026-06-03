<script lang="ts">
  import type { PageProps } from "./$types";
  import RecipeCard from "$lib/components/recipes/RecipeCard.svelte";

  let { data }: PageProps = $props();
</script>

<h1>Welcome to SvelteKit</h1>
<p>
  Visit <a href="https://svelte.dev/docs/kit">svelte.dev/docs/kit</a> to read the
  documentation
</p>
<ul class="grid gap-4 sm:grid-cols-2">
  {#each data.recipes as recipe (recipe.id)}
    <li>
      <RecipeCard {recipe} />
    </li>
  {/each}
</ul>
