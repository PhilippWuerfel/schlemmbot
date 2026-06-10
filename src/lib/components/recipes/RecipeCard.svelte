<script lang="ts">
	import * as Card from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import { Clock, Users } from '@lucide/svelte';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { RecipeListItem } from '$lib/recipes/types';

	let { recipe }: { recipe: RecipeListItem } = $props();

	const { t } = useI18n();
</script>

<a
	href="/recipes/{recipe.id}"
	class="block h-full rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
>
	<Card.Root class="h-full transition-colors hover:bg-accent/40">
		<Card.Header>
			<Card.Title class="min-w-0 break-words">{recipe.title}</Card.Title>
			{#if recipe.summary}
				<Card.Description class="line-clamp-2">{recipe.summary}</Card.Description>
			{/if}
		</Card.Header>
		<Card.Footer class="flex flex-wrap gap-2 text-sm text-muted-foreground">
			{#if recipe.category}
				<Badge variant="secondary">{recipe.category}</Badge>
			{/if}
			<span class="flex items-center gap-1">
				<Users class="size-4" aria-hidden="true" />
				{recipe.servings}
			</span>
			{#if recipe.prepMinutes}
				<span class="flex items-center gap-1">
					<Clock class="size-4" aria-hidden="true" />
					{t('common_minutes', { count: recipe.prepMinutes })}
				</span>
			{/if}
		</Card.Footer>
	</Card.Root>
</a>
