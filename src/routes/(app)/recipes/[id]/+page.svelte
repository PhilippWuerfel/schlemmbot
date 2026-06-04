<script lang="ts">
	import type { PageProps } from './$types';
	import { Badge } from '$lib/components/ui/badge';
	import { Separator } from '$lib/components/ui/separator';
	import { ArrowLeft, Clock, Users } from '@lucide/svelte';

	let { data }: PageProps = $props();
	const recipe = $derived(data.recipe);

	const formatAmount = (amount: number | null, unit: string | null) =>
		[amount, unit].filter((v) => v != null && v !== '').join(' ');
</script>

<article class="mx-auto flex max-w-2xl flex-col gap-6">
	<a
		href="/recipes"
		class="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
	>
		<ArrowLeft class="size-4" aria-hidden="true" />
		Recipes
	</a>

	<header class="flex flex-col gap-3">
		<h1 class="text-2xl font-semibold break-words">{recipe.title}</h1>
		{#if recipe.summary}
			<p class="text-muted-foreground">{recipe.summary}</p>
		{/if}
		<div class="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
			{#if recipe.category}
				<Badge variant="secondary">{recipe.category}</Badge>
			{/if}
			<span class="flex items-center gap-1">
				<Users class="size-4" aria-hidden="true" />
				{recipe.servings} servings
			</span>
			{#if recipe.prepMinutes}
				<span class="flex items-center gap-1">
					<Clock class="size-4" aria-hidden="true" />
					{recipe.prepMinutes} min
				</span>
			{/if}
		</div>
	</header>

	<Separator />

	<section class="flex flex-col gap-3">
		<h2 class="text-lg font-semibold">Ingredients</h2>
		{#if recipe.ingredients.length === 0}
			<p class="text-muted-foreground">No ingredients listed.</p>
		{:else}
			<ul class="flex flex-col gap-1">
				{#each recipe.ingredients as ingredient (ingredient.id)}
					<li class="flex justify-between gap-4 border-b py-1 last:border-0">
						<span class="min-w-0 break-words">{ingredient.name}</span>
						<span class="shrink-0 text-muted-foreground"
							>{formatAmount(ingredient.amount, ingredient.unit)}</span
						>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-lg font-semibold">Steps</h2>
		{#if recipe.steps.length === 0}
			<p class="text-muted-foreground">No steps listed.</p>
		{:else}
			<ol class="flex flex-col gap-3">
				{#each recipe.steps as step, i (i)}
					<li class="flex gap-3">
						<span
							class="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-medium"
							aria-hidden="true">{i + 1}</span
						>
						<span class="min-w-0 break-words">{step}</span>
					</li>
				{/each}
			</ol>
		{/if}
	</section>
</article>
