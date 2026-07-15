<script lang="ts">
	import type { PageProps } from './$types';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import { BRAND } from '$lib/brand';
	import { useI18n } from '$lib/i18n/context.svelte';
	import { importSharedRecipe } from '$lib/remote-functions/recipe-share.remote';
	import RecipeContent from '$lib/recipes/RecipeContent.svelte';

	let { data }: PageProps = $props();
	const { t } = useI18n();
	let importing = $state(false);
	let importError = $state<string | null>(null);
	const token = $derived(page.url.pathname.split('/').at(-1) ?? '');

	async function handleImport() {
		importing = true;
		importError = null;
		try {
			const { recipeId } = await importSharedRecipe(token);
			await goto(`/recipes/${recipeId}`);
		} catch {
			importError = t('recipe_share_import_error');
			importing = false;
		}
	}
</script>

<svelte:head>
	<title>{data.recipe.title} | {BRAND}</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="mx-auto flex min-h-svh max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6">
	<header class="flex items-center justify-between border-b pb-4">
		<a href="/" class="inline-flex min-h-11 min-w-11 items-center text-xl font-semibold tracking-tight sm:min-h-0 sm:min-w-0">{BRAND}</a>
		{#if data.viewer === 'anonymous'}
			<a class="inline-flex min-h-11 min-w-11 items-center justify-center text-sm font-medium underline-offset-4 hover:underline sm:min-h-0 sm:min-w-0" href={`/login?next=${encodeURIComponent(page.url.pathname)}`}>{t('login_title')}</a>
		{/if}
	</header>

	<article class="flex flex-col gap-6"><RecipeContent recipe={data.recipe} /></article>

	<Card.Root>
		<Card.Header><Card.Title>{t('recipe_share_use_title')}</Card.Title></Card.Header>
		<Card.Content class="flex flex-col gap-4">
			{#if data.viewer === 'anonymous'}
				<p class="text-muted-foreground">{t('recipe_share_anonymous_desc')}</p>
				<div class="flex flex-col gap-2 sm:flex-row">
					<Button href={`/register?next=${encodeURIComponent(page.url.pathname)}`}>{t('recipe_share_register')}</Button>
					<Button href={`/login?next=${encodeURIComponent(page.url.pathname)}`} variant="outline">{t('login_title')}</Button>
				</div>
			{:else if data.viewer === 'owner'}
				<p class="text-muted-foreground">{t('recipe_share_owner_desc')}</p>
				<Button href={`/recipes/${data.recipe.id}`}>{t('recipe_share_open')}</Button>
			{:else}
				<p class="text-muted-foreground">{t('recipe_share_visitor_desc')}</p>
				<Button disabled={importing} onclick={handleImport}>{importing ? t('recipe_share_importing') : t('recipe_share_import')}</Button>
				{#if importError}<p class="text-sm text-destructive" role="alert">{importError}</p>{/if}
			{/if}
		</Card.Content>
	</Card.Root>
</main>
