<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import { formatQuantity } from '$lib/format';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { RecipeDetail, SharedRecipe } from './types';
	import { Clock, Users } from '@lucide/svelte';

	interface Props {
		recipe: RecipeDetail | SharedRecipe;
		actions?: Snippet;
	}

	let { recipe, actions }: Props = $props();
	const { t } = useI18n();
</script>

<header class="flex flex-col gap-3">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<h1 class="min-w-0 text-2xl font-semibold break-words">{recipe.title}</h1>
		{#if actions}
			<div class="flex flex-wrap gap-2">{@render actions()}</div>
		{/if}
	</div>
	{#if recipe.summary}
		<p class="text-muted-foreground">{recipe.summary}</p>
	{/if}
	<div class="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
		{#if recipe.category}<Badge variant="secondary">{recipe.category}</Badge>{/if}
		<span class="flex items-center gap-1">
			<Users class="size-4" aria-hidden="true" />
			{t('recipe_servings_count', { count: recipe.servings })}
		</span>
		{#if recipe.prepMinutes}
			<span class="flex items-center gap-1">
				<Clock class="size-4" aria-hidden="true" />
				{t('common_minutes', { count: recipe.prepMinutes })}
			</span>
		{/if}
	</div>
</header>

<Separator />

<section class="flex flex-col gap-3">
	<h2 class="text-lg font-semibold">{t('recipe_ingredients')}</h2>
	{#if recipe.ingredients.length === 0}
		<p class="text-muted-foreground">{t('recipe_no_ingredients')}</p>
	{:else}
		<ul class="flex flex-col gap-1">
			{#each recipe.ingredients as ingredient (ingredient.position)}
				<li class="flex justify-between gap-4 border-b py-1 last:border-0">
					<span class="min-w-0 break-words">{ingredient.name}</span>
					<span class="shrink-0 text-muted-foreground">{formatQuantity(ingredient.amount, ingredient.unit)}</span>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<section class="flex flex-col gap-3">
	<h2 class="text-lg font-semibold">{t('recipe_steps')}</h2>
	{#if recipe.steps.length === 0}
		<p class="text-muted-foreground">{t('recipe_no_steps')}</p>
	{:else}
		<ol class="flex flex-col gap-3">
			{#each recipe.steps as step, i (i)}
				<li class="flex gap-3">
					<span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-medium" aria-hidden="true">{i + 1}</span>
					<span class="min-w-0 break-words">{step}</span>
				</li>
			{/each}
		</ol>
	{/if}
</section>
