<script lang="ts">
	import * as Card from '$lib/components/ui/card';
	import { Clock, Users } from '@lucide/svelte';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { RecipeDraftPartial } from '$lib/recipes/types';

	// A draft still streaming in: render whatever fields have arrived, skeletons for
	// the rest. No id yet (not persisted), so this is not a link — see RecipeCard.svelte.
	let { recipe }: { recipe: RecipeDraftPartial } = $props();

	const { t } = useI18n();
</script>

<Card.Root class="h-full" aria-busy="true">
	<Card.Header>
		{#if recipe.title}
			<Card.Title class="min-w-0 break-words">{recipe.title}</Card.Title>
		{:else}
			<div class="h-5 w-3/4 animate-pulse rounded bg-muted"></div>
		{/if}
		{#if recipe.summary}
			<Card.Description class="line-clamp-2">{recipe.summary}</Card.Description>
		{:else}
			<div class="mt-1 h-4 w-full animate-pulse rounded bg-muted/70"></div>
		{/if}
	</Card.Header>
	<Card.Footer class="flex flex-wrap gap-2 text-sm text-muted-foreground">
		{#if recipe.servings}
			<span class="flex items-center gap-1">
				<Users class="size-4" aria-hidden="true" />
				{recipe.servings}
			</span>
		{/if}
		{#if recipe.prepMinutes}
			<span class="flex items-center gap-1">
				<Clock class="size-4" aria-hidden="true" />
				{t('common_minutes', { count: recipe.prepMinutes })}
			</span>
		{/if}
		{#if !recipe.servings && !recipe.prepMinutes}
			<div class="h-4 w-24 animate-pulse rounded bg-muted/70"></div>
		{/if}
	</Card.Footer>
</Card.Root>
