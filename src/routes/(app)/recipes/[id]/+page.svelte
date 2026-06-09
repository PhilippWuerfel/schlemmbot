<script lang="ts">
	import type { PageProps } from './$types';
	import { goto, invalidateAll } from '$app/navigation';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Separator } from '$lib/components/ui/separator';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { ArrowLeft, Clock, MessageSquare, Pencil, Trash2, Users } from '@lucide/svelte';
	import { formatQuantity } from '$lib/format';
	import { deleteRecipe, proposeEdit, updateRecipe } from '$lib/remote-functions/recipe.remote';
	import RecipeEditForm from '$lib/recipes/RecipeEditForm.svelte';
	import RecipeProposalReview from '$lib/recipes/RecipeProposalReview.svelte';
	import ChatPanel from '$lib/recipes/ChatPanel.svelte';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { RecipeEditInput } from '$lib/schemas/recipe';
	import type { RecipeEditAction } from '$lib/recipes/types';

	let { data }: PageProps = $props();
	const { t } = useI18n();
	const recipe = $derived(data.recipe);

	let editing = $state(false);
	let deleting = $state(false);
	let deleteError = $state<string | null>(null);

	// Chat-driven edit: the assistant calls proposeRecipeEdit (a one-line summary); we
	// ask the stronger model to build the full structured proposal, then show it for
	// review/confirm. `proposal` holds the proposed recipe while the review is open.
	let proposing = $state(false);
	let proposeError = $state<string | null>(null);
	let proposal = $state<RecipeEditInput | null>(null);

	async function handlePropose(changeSummary: string) {
		proposeError = null;
		proposing = true;
		try {
			const result = await proposeEdit({ id: recipe.id, changeSummary });
			proposal = result.recipe;
		} catch {
			proposeError = t('recipe_propose_error');
		} finally {
			proposing = false;
		}
	}

	// Manual edit: a single "Save changes" action that updates in place.
	const editActions: RecipeEditAction[] = [
		{
			label: t('common_save_changes'),
			run: async (input) => {
				await updateRecipe({ id: recipe.id, draft: input });
				editing = false;
				await invalidateAll();
			}
		}
	];

	async function handleDelete() {
		deleting = true;
		deleteError = null;
		try {
			await deleteRecipe(recipe.id);
			await goto('/recipes');
		} catch {
			deleteError = t('recipe_delete_error');
			deleting = false;
		}
	}

	async function onProposalApplied() {
		proposal = null;
		await invalidateAll(); // re-run the page load so the detail reflects the edit
	}
</script>

<article class="mx-auto flex max-w-2xl flex-col gap-6">
	<a
		href="/recipes"
		class="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
	>
		<ArrowLeft class="size-4" aria-hidden="true" />
		{t('recipe_back_to_recipes')}
	</a>

	{#if editing}
		<RecipeEditForm {recipe} actions={editActions} onCancel={() => (editing = false)} />
	{:else if proposal}
		<RecipeProposalReview
			current={recipe}
			proposed={proposal}
			onApplied={onProposalApplied}
			onCancel={() => (proposal = null)}
		/>
	{:else}
		<header class="flex flex-col gap-3">
			<div class="flex items-start justify-between gap-3">
				<h1 class="text-2xl font-semibold break-words">{recipe.title}</h1>
				<div class="flex shrink-0 gap-2">
					<Button variant="outline" size="sm" onclick={() => (editing = true)}>
						<Pencil class="size-4" aria-hidden="true" /> {t('recipe_edit')}
					</Button>
					<AlertDialog.Root>
						<AlertDialog.Trigger>
							{#snippet child({ props })}
								<Button {...props} variant="outline" size="sm" class="text-destructive">
									<Trash2 class="size-4" aria-hidden="true" /> {t('recipe_delete')}
								</Button>
							{/snippet}
						</AlertDialog.Trigger>
						<AlertDialog.Content>
							<AlertDialog.Header>
								<AlertDialog.Title>{t('recipe_delete_title')}</AlertDialog.Title>
								<AlertDialog.Description>
									{t('recipe_delete_desc', { title: recipe.title })}
								</AlertDialog.Description>
							</AlertDialog.Header>
							<AlertDialog.Footer>
								<AlertDialog.Cancel disabled={deleting}>{t('common_cancel')}</AlertDialog.Cancel>
								<AlertDialog.Action
									type="button"
									variant="destructive"
									disabled={deleting}
									onclick={handleDelete}
								>
									{deleting ? t('recipe_deleting') : t('recipe_delete')}
								</AlertDialog.Action>
							</AlertDialog.Footer>
						</AlertDialog.Content>
					</AlertDialog.Root>
				</div>
			</div>
			{#if recipe.summary}
				<p class="text-muted-foreground">{recipe.summary}</p>
			{/if}
			<div class="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
				{#if recipe.category}
					<Badge variant="secondary">{recipe.category}</Badge>
				{/if}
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
			{#if deleteError}
				<p class="text-sm text-destructive" role="alert">{deleteError}</p>
			{/if}
		</header>

		<Separator />

		<section class="flex flex-col gap-3">
			<h2 class="text-lg font-semibold">{t('recipe_ingredients')}</h2>
			{#if recipe.ingredients.length === 0}
				<p class="text-muted-foreground">{t('recipe_no_ingredients')}</p>
			{:else}
				<ul class="flex flex-col gap-1">
					{#each recipe.ingredients as ingredient (ingredient.id)}
						<li class="flex justify-between gap-4 border-b py-1 last:border-0">
							<span class="min-w-0 break-words">{ingredient.name}</span>
							<span class="shrink-0 text-muted-foreground"
								>{formatQuantity(ingredient.amount, ingredient.unit)}</span
							>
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

		<Separator />

		<section class="flex flex-col gap-3">
			<h2 class="flex items-center gap-2 text-lg font-semibold">
				<MessageSquare class="size-5" aria-hidden="true" />
				{t('recipe_ask')}
			</h2>
			{#if proposing}
				<p class="text-sm text-muted-foreground">{t('recipe_preparing_edit')}</p>
			{/if}
			{#if proposeError}
				<p class="text-sm text-destructive" role="alert">{proposeError}</p>
			{/if}
			<ChatPanel recipeId={recipe.id} initialMessages={data.messages} onPropose={handlePropose} />
		</section>
	{/if}
</article>
