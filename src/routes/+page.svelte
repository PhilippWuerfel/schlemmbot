<script lang="ts">
  import type { PageProps } from "./$types";
  import { enhance } from "$app/forms";
  import RecipeCard from "$lib/components/recipes/RecipeCard.svelte";
  import { Button } from "$lib/components/ui/button";

  let { data }: PageProps = $props();
</script>

<header class="flex items-center justify-between">
  <h1>Recipes</h1>
  <form method="post" action="?/logout" use:enhance>
    <Button type="submit" variant="outline">Log out</Button>
  </form>
</header>
<ul class="grid gap-4 sm:grid-cols-2">
  {#each data.recipes as recipe (recipe.id)}
    <li>
      <RecipeCard {recipe} />
    </li>
  {/each}
</ul>
