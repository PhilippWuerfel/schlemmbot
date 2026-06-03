<script lang="ts">

    import * as Card from "$lib/components/ui/card/index.js";

    import type { RecipeListItem } from '$lib/recipes/types';

    type Props = {
        recipe: RecipeListItem;
    };

    let { recipe }: Props = $props();
</script>
 
<Card.Root>
 <Card.Header>
  <Card.Title>{recipe.title}</Card.Title>
  <Card.Description>Card Description</Card.Description>
 </Card.Header>
 <Card.Content>
  <p>Card Content</p>
 </Card.Content>
 <Card.Footer>
  <p>Card Footer</p>
 </Card.Footer>
</Card.Root>