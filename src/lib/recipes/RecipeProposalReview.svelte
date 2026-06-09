<script lang="ts">
	import { goto } from '$app/navigation';
	import RecipeEditForm from '$lib/recipes/RecipeEditForm.svelte';
	import { updateRecipe, createRecipe } from '$lib/remote-functions/recipe.remote';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { RecipeEditInput } from '$lib/schemas/recipe';
	import type { RecipeDetail, RecipeEditAction, RecipeEditSeed } from '$lib/recipes/types';

	let {
		current,
		proposed,
		onApplied,
		onCancel
	}: {
		current: RecipeDetail;
		proposed: RecipeEditInput;
		onApplied: () => void;
		onCancel: () => void;
	} = $props();

	const { t } = useI18n();

	// A compact field-level diff so the user can see what the assistant changed before
	// confirming. The form below holds the (editable) proposed values.
	function buildChanges(c: RecipeDetail, p: RecipeEditInput): string[] {
		const out: string[] = [];
		if (c.title !== p.title) out.push(t('proposal_change_title', { from: c.title, to: p.title }));
		if ((c.summary ?? '') !== (p.summary ?? '')) out.push(t('proposal_change_summary'));
		if (c.servings !== p.servings)
			out.push(t('proposal_change_servings', { from: c.servings, to: p.servings }));
		if ((c.prepMinutes ?? null) !== (p.prepMinutes ?? null))
			out.push(t('proposal_change_prep', { from: c.prepMinutes ?? '—', to: p.prepMinutes ?? '—' }));
		if (c.ingredients.length !== p.ingredients.length)
			out.push(
				t('proposal_change_ingredients', { from: c.ingredients.length, to: p.ingredients.length })
			);
		if (c.steps.length !== p.steps.length)
			out.push(t('proposal_change_steps', { from: c.steps.length, to: p.steps.length }));
		return out;
	}
	const changes = $derived(buildChanges(current, proposed));

	const seed: RecipeEditSeed = $derived({
		title: proposed.title,
		summary: proposed.summary,
		servings: proposed.servings,
		prepMinutes: proposed.prepMinutes,
		ingredients: proposed.ingredients.map((i) => ({
			name: i.name,
			amount: i.amount ?? null,
			unit: i.unit ?? null
		})),
		steps: proposed.steps
	});

	const actions: RecipeEditAction[] = [
		{
			label: t('proposal_update'),
			run: async (input) => {
				await updateRecipe({ id: current.id, draft: input });
				onApplied();
			}
		},
		{
			label: t('proposal_save_copy'),
			variant: 'outline',
			run: async (input) => {
				const created = await createRecipe(input);
				await goto(`/recipes/${created.id}`);
			}
		}
	];
</script>

<div class="flex flex-col gap-4">
	<div class="rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
		<p class="font-medium">{t('proposal_heading')}</p>
		{#if changes.length > 0}
			<ul class="mt-1 list-disc pl-5 text-muted-foreground">
				{#each changes as c (c)}
					<li>{c}</li>
				{/each}
			</ul>
		{:else}
			<p class="mt-1 text-muted-foreground">{t('proposal_minor')}</p>
		{/if}
	</div>

	<RecipeEditForm recipe={current} {seed} {actions} {onCancel} />
</div>
