<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { Plus, X } from '@lucide/svelte';
	import { recipeEditInput, type RecipeEditInput } from '$lib/schemas/recipe';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { RecipeDetail, RecipeEditSeed, RecipeEditAction } from '$lib/recipes/types';

	let {
		recipe,
		seed,
		actions,
		onCancel
	}: {
		recipe: RecipeDetail;
		seed?: RecipeEditSeed;
		actions: RecipeEditAction[];
		onCancel: () => void;
	} = $props();

	const { t } = useI18n();

	type IngredientRow = { name: string; amount: number | null; unit: string };

	// Seed from the explicit `seed` (a proposed edit) when given, else the recipe itself.
	// Read once to initialise the editable copy below.
	// svelte-ignore state_referenced_locally
	const start: RecipeEditSeed = seed ?? {
		title: recipe.title,
		summary: recipe.summary,
		servings: recipe.servings,
		prepMinutes: recipe.prepMinutes,
		ingredients: recipe.ingredients.map((i) => ({ name: i.name, amount: i.amount, unit: i.unit })),
		steps: recipe.steps
	};

	// svelte-ignore state_referenced_locally
	let title = $state(start.title);
	// svelte-ignore state_referenced_locally
	let summary = $state(start.summary ?? '');
	// svelte-ignore state_referenced_locally
	let servings = $state<number | null>(start.servings);
	// svelte-ignore state_referenced_locally
	let prepMinutes = $state<number | null>(start.prepMinutes);
	// svelte-ignore state_referenced_locally
	let ingredients = $state<IngredientRow[]>(
		start.ingredients.map((i) => ({ name: i.name, amount: i.amount, unit: i.unit ?? '' }))
	);
	// svelte-ignore state_referenced_locally
	let steps = $state<string[]>([...start.steps]);

	let error = $state<string | null>(null);
	let busy = $state(false);

	const addIngredient = () =>
		(ingredients = [...ingredients, { name: '', amount: null, unit: '' }]);
	const removeIngredient = (i: number) => (ingredients = ingredients.filter((_, j) => j !== i));
	const addStep = () => (steps = [...steps, '']);
	const removeStep = (i: number) => (steps = steps.filter((_, j) => j !== i));

	function validate(): RecipeEditInput | null {
		const parsed = recipeEditInput.safeParse({
			title: title.trim(),
			summary: summary.trim() || null,
			servings: servings === null ? Number.NaN : Number(servings),
			prepMinutes: prepMinutes === null ? null : Number(prepMinutes),
			ingredients: ingredients
				.filter((i) => i.name.trim() !== '')
				.map((i) => ({
					name: i.name.trim(),
					amount: i.amount === null ? null : Number(i.amount),
					unit: i.unit.trim() || null
				})),
			steps: steps.map((s) => s.trim()).filter((s) => s !== '')
		});
		if (!parsed.success) {
			// Show the localized prompt, not the raw (English-only) Zod issue message.
			error = t('edit_check_fields');
			return null;
		}
		return parsed.data;
	}

	async function runAction(action: RecipeEditAction) {
		error = null;
		const input = validate();
		if (!input) return;
		busy = true;
		try {
			await action.run(input);
		} catch (e) {
			error = (e instanceof Error && e.message) || t('common_could_not_save');
		} finally {
			busy = false;
		}
	}
</script>

<form
	class="flex flex-col gap-5"
	onsubmit={(e) => {
		e.preventDefault();
		runAction(actions[0]);
	}}
>
	<div class="flex flex-col gap-1.5">
		<Label for="title">{t('edit_title')}</Label>
		<Input id="title" bind:value={title} maxlength={200} required />
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="summary">{t('edit_summary')}</Label>
		<textarea
			id="summary"
			bind:value={summary}
			rows="2"
			maxlength={2000}
			class="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring min-h-16 w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
		></textarea>
	</div>

	<div class="flex gap-4">
		<div class="flex flex-col gap-1.5">
			<Label for="servings">{t('edit_servings')}</Label>
			<Input id="servings" type="number" inputmode="numeric" min="1" max="100" bind:value={servings} class="w-28" />
		</div>
		<div class="flex flex-col gap-1.5">
			<Label for="prepMinutes">{t('edit_prep')}</Label>
			<Input id="prepMinutes" type="number" inputmode="numeric" min="1" bind:value={prepMinutes} class="w-28" placeholder="—" />
		</div>
	</div>

	<div class="flex flex-col gap-2">
		<span class="text-sm font-medium">{t('edit_ingredients')}</span>
		{#each ingredients as ingredient, i (i)}
			<div class="flex items-center gap-2">
				<Input bind:value={ingredient.name} placeholder={t('edit_ingredient_name')} class="flex-1" aria-label={t('edit_ingredient_name_label')} />
				<Input type="number" inputmode="decimal" step="any" bind:value={ingredient.amount} placeholder={t('edit_ingredient_qty')} class="w-20" aria-label={t('edit_ingredient_amount_label')} />
				<Input bind:value={ingredient.unit} placeholder={t('edit_ingredient_unit')} class="w-24" aria-label={t('edit_ingredient_unit')} />
				<Button type="button" variant="ghost" size="icon" aria-label={t('edit_remove_ingredient')} onclick={() => removeIngredient(i)}>
					<X class="size-4" />
				</Button>
			</div>
		{/each}
		<Button type="button" variant="outline" size="sm" class="w-fit" onclick={addIngredient}>
			<Plus class="size-4" /> {t('edit_add_ingredient')}
		</Button>
	</div>

	<div class="flex flex-col gap-2">
		<span class="text-sm font-medium">{t('edit_steps')}</span>
		{#each steps as _, i (i)}
			<div class="flex items-start gap-2">
				<span class="mt-2.5 w-5 shrink-0 text-sm text-muted-foreground" aria-hidden="true">{i + 1}.</span>
				<Input bind:value={steps[i]} placeholder={t('edit_step_placeholder')} class="flex-1" aria-label={t('edit_step_label', { number: i + 1 })} />
				<Button type="button" variant="ghost" size="icon" aria-label={t('edit_remove_step')} onclick={() => removeStep(i)}>
					<X class="size-4" />
				</Button>
			</div>
		{/each}
		<Button type="button" variant="outline" size="sm" class="w-fit" onclick={addStep}>
			<Plus class="size-4" /> {t('edit_add_step')}
		</Button>
	</div>

	{#if error}
		<p class="text-sm text-destructive" role="alert">{error}</p>
	{/if}

	<div class="flex flex-wrap gap-2">
		{#each actions as action, i (action.label)}
			<Button
				type={i === 0 ? 'submit' : 'button'}
				variant={action.variant ?? 'default'}
				disabled={busy}
				onclick={i === 0 ? undefined : () => runAction(action)}
			>
				{action.label}
			</Button>
		{/each}
		<Button type="button" variant="ghost" onclick={onCancel} disabled={busy}>{t('common_cancel')}</Button>
	</div>
</form>
