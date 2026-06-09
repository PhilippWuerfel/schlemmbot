<script lang="ts">
	import type { PageProps } from './$types';
	import RecipeCard from '$lib/components/recipes/RecipeCard.svelte';
	import { Input } from '$lib/components/ui/input';
	import { useI18n } from '$lib/i18n/context.svelte';

	let { data }: PageProps = $props();

	const { t } = useI18n();

	let q = $state('');
	const filtered = $derived(
		data.recipes.filter((r) => r.title.toLowerCase().includes(q.toLowerCase()))
	);
</script>

<div class="mx-auto flex max-w-5xl flex-col gap-4">
	<h1 class="text-2xl font-semibold">{t('recipes_title')}</h1>

	<Input
		type="search"
		placeholder={t('recipes_search_placeholder')}
		bind:value={q}
		aria-label={t('recipes_search_label')}
	/>

	{#if filtered.length === 0}
		<p class="text-muted-foreground">{t('recipes_none_match', { query: q })}</p>
	{:else}
		<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each filtered as recipe (recipe.id)}
				<li class="min-w-0">
					<RecipeCard {recipe} />
				</li>
			{/each}
		</ul>
	{/if}
</div>
