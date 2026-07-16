<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { Plus, X } from '@lucide/svelte';
	import { recipeEditInput, type RecipeEditInput } from '$lib/schemas/recipe';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { RecipeDetail, RecipeEditAction } from '$lib/recipes/types';

	let {
		recipe,
		action,
		onCancel
	}: {
		recipe: RecipeDetail;
		action: RecipeEditAction;
		onCancel: () => void;
	} = $props();

	const { t } = useI18n();

	type IngredientRow = { name: string; amount: number | null; unit: string };

	// The editable copy is seeded once from the recipe being edited.
	// svelte-ignore state_referenced_locally
	const start = {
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
	let invalidField = $state<string | null>(null);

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
			ingredients: ingredients.map((i) => ({
					name: i.name.trim(),
					amount: i.amount === null ? null : Number(i.amount),
					unit: i.unit.trim() || null
				})),
			steps: steps.map((s) => s.trim())
		});
		if (!parsed.success) {
			const issue = parsed.error.issues[0];
			const field = String(issue?.path[0] ?? '');
			const index = typeof issue?.path[1] === 'number' ? issue.path[1] : null;
			const nested = String(issue?.path[2] ?? '');
			invalidField =
				field === 'ingredients' && index !== null
					? `ingredient-${nested || 'name'}-${index}`
					: field === 'steps' && index !== null
					? `step-${index}`
					: field;
			error =
				field === 'title'
					? t('edit_title_invalid')
					: field === 'servings'
					? t('edit_servings_invalid')
					: field === 'prepMinutes'
					? t('edit_prep_invalid')
					: field === 'ingredients'
					? t('edit_ingredient_invalid')
					: field === 'steps'
					? t('edit_step_invalid')
					: t('edit_check_fields');
			queueMicrotask(() => document.getElementById(invalidField!)?.focus());
			return null;
		}
		return parsed.data;
	}

	async function runAction(action: RecipeEditAction) {
		error = null;
		invalidField = null;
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
		runAction(action);
	}}
>
	<div class="flex flex-col gap-1.5">
		<Label for="title">{t('edit_title')}</Label>
		<Input
			id="title"
			bind:value={title}
			maxlength={200}
			required
			aria-invalid={invalidField === 'title'}
			aria-describedby={invalidField === 'title' ? 'recipe-edit-error' : undefined}
		/>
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
			<Input id="servings" type="number" inputmode="numeric" min="1" max="100" bind:value={servings} class="w-28" aria-invalid={invalidField === 'servings'} aria-describedby={invalidField === 'servings' ? 'recipe-edit-error' : undefined} />
		</div>
		<div class="flex flex-col gap-1.5">
			<Label for="prepMinutes">{t('edit_prep')}</Label>
			<Input id="prepMinutes" type="number" inputmode="numeric" min="1" bind:value={prepMinutes} class="w-28" placeholder="—" aria-invalid={invalidField === 'prepMinutes'} aria-describedby={invalidField === 'prepMinutes' ? 'recipe-edit-error' : undefined} />
		</div>
	</div>

	<div class="flex flex-col gap-2">
		<span class="text-sm font-medium">{t('edit_ingredients')}</span>
		{#each ingredients as ingredient, i (i)}
			<div class="flex items-center gap-2">
				<Input id={`ingredient-name-${i}`} bind:value={ingredient.name} placeholder={t('edit_ingredient_name')} class="flex-1" aria-label={t('edit_ingredient_name_label')} aria-invalid={invalidField === `ingredient-name-${i}`} aria-describedby={invalidField === `ingredient-name-${i}` ? 'recipe-edit-error' : undefined} />
				<Input id={`ingredient-amount-${i}`} type="number" inputmode="decimal" step="any" bind:value={ingredient.amount} placeholder={t('edit_ingredient_qty')} class="w-20" aria-label={t('edit_ingredient_amount_label')} aria-invalid={invalidField === `ingredient-amount-${i}`} aria-describedby={invalidField === `ingredient-amount-${i}` ? 'recipe-edit-error' : undefined} />
				<Input id={`ingredient-unit-${i}`} bind:value={ingredient.unit} placeholder={t('edit_ingredient_unit')} class="w-24" aria-label={t('edit_ingredient_unit')} aria-invalid={invalidField === `ingredient-unit-${i}`} aria-describedby={invalidField === `ingredient-unit-${i}` ? 'recipe-edit-error' : undefined} />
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
				<Input id={`step-${i}`} bind:value={steps[i]} placeholder={t('edit_step_placeholder')} class="flex-1" aria-label={t('edit_step_label', { number: i + 1 })} aria-invalid={invalidField === `step-${i}`} aria-describedby={invalidField === `step-${i}` ? 'recipe-edit-error' : undefined} />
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
		<p id="recipe-edit-error" class="text-sm text-destructive" role="alert">{error}</p>
	{/if}

	<div class="flex flex-wrap gap-2">
		<Button type="submit" disabled={busy}>{action.label}</Button>
		<Button type="button" variant="ghost" onclick={onCancel} disabled={busy}>{t('common_cancel')}</Button>
	</div>
</form>
