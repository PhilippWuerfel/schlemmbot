<script lang="ts">
	import type { PageProps } from './$types';
	import { Heart } from '@lucide/svelte';
	import RecipeCard from '$lib/components/recipes/RecipeCard.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { useI18n } from '$lib/i18n/context.svelte';

	let { data }: PageProps = $props();

	const { t } = useI18n();

	let q = $state('');
	let favoritesOnly = $state(false);
	const filtered = $derived(
		data.recipes.filter(
			(r) =>
				r.title.toLowerCase().includes(q.toLowerCase()) &&
				(!favoritesOnly || r.isFavorite)
		)
	);
</script>

<div class="flex flex-col gap-6">
	<h1 class="text-2xl font-semibold tracking-tight md:text-3xl">{t('recipes_title')}</h1>

	<div class="flex gap-2">
		<Input
			type="search"
			placeholder={t('recipes_search_placeholder')}
			bind:value={q}
			aria-label={t('recipes_search_label')}
			class="min-w-0 flex-1"
		/>
		<Button
			variant={favoritesOnly ? 'default' : 'outline'}
			aria-pressed={favoritesOnly}
			onclick={() => (favoritesOnly = !favoritesOnly)}
		>
			<Heart class="size-4" fill={favoritesOnly ? 'currentColor' : 'none'} aria-hidden="true" />
			{t('recipes_favorites_filter')}
		</Button>
	</div>

	{#if filtered.length === 0}
		<p class="text-muted-foreground">
			{q
				? t('recipes_none_match', { query: q })
				: favoritesOnly
					? t('recipes_none_favorites')
					: t('recipes_none')}
		</p>
	{:else}
		<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
			{#each filtered as recipe (recipe.id)}
				<li class="min-w-0">
					<RecipeCard {recipe} />
				</li>
			{/each}
		</ul>
	{/if}
</div>
