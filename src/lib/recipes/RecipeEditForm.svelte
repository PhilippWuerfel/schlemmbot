<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { Plus, X } from '@lucide/svelte';
	import { recipeEditInput } from '$lib/schemas/recipe';
	import { updateRecipe } from '$lib/remote-functions/recipe.remote';
	import type { RecipeDetail } from '$lib/recipes/types';

	let {
		recipe,
		onDone,
		onCancel
	}: {
		recipe: RecipeDetail;
		onDone: (updated: RecipeDetail) => void;
		onCancel: () => void;
	} = $props();

	type IngredientRow = { name: string; amount: number | null; unit: string };

	// Local editable copy, seeded from the recipe (read once — hence the ignores).
	// svelte-ignore state_referenced_locally
	let title = $state(recipe.title);
	// svelte-ignore state_referenced_locally
	let summary = $state(recipe.summary ?? '');
	// svelte-ignore state_referenced_locally
	let servings = $state<number | null>(recipe.servings);
	// svelte-ignore state_referenced_locally
	let prepMinutes = $state<number | null>(recipe.prepMinutes);
	// svelte-ignore state_referenced_locally
	let ingredients = $state<IngredientRow[]>(
		recipe.ingredients.map((i) => ({ name: i.name, amount: i.amount, unit: i.unit ?? '' }))
	);
	// svelte-ignore state_referenced_locally
	let steps = $state<string[]>([...recipe.steps]);

	let error = $state<string | null>(null);
	let saving = $state(false);

	const addIngredient = () =>
		(ingredients = [...ingredients, { name: '', amount: null, unit: '' }]);
	const removeIngredient = (i: number) => (ingredients = ingredients.filter((_, j) => j !== i));
	const addStep = () => (steps = [...steps, '']);
	const removeStep = (i: number) => (steps = steps.filter((_, j) => j !== i));

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		// Normalise before validating: drop blank ingredient/step rows, empty text → null.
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
			error = parsed.error.issues[0]?.message ?? 'Please check the recipe fields.';
			return;
		}
		saving = true;
		try {
			const updated = await updateRecipe({ id: recipe.id, draft: parsed.data });
			onDone(updated);
		} catch (e) {
			error = (e instanceof Error && e.message) || 'Could not save this recipe. Please try again.';
		} finally {
			saving = false;
		}
	}
</script>

<form class="flex flex-col gap-5" onsubmit={handleSubmit}>
	<div class="flex flex-col gap-1.5">
		<Label for="title">Title</Label>
		<Input id="title" bind:value={title} maxlength={200} required />
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="summary">Summary</Label>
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
			<Label for="servings">Servings</Label>
			<Input id="servings" type="number" inputmode="numeric" min="1" max="100" bind:value={servings} class="w-28" />
		</div>
		<div class="flex flex-col gap-1.5">
			<Label for="prepMinutes">Prep (min)</Label>
			<Input id="prepMinutes" type="number" inputmode="numeric" min="1" bind:value={prepMinutes} class="w-28" placeholder="—" />
		</div>
	</div>

	<div class="flex flex-col gap-2">
		<span class="text-sm font-medium">Ingredients</span>
		{#each ingredients as ingredient, i (i)}
			<div class="flex items-center gap-2">
				<Input bind:value={ingredient.name} placeholder="Name" class="flex-1" aria-label="Ingredient name" />
				<Input type="number" inputmode="decimal" bind:value={ingredient.amount} placeholder="Qty" class="w-20" aria-label="Amount" />
				<Input bind:value={ingredient.unit} placeholder="Unit" class="w-24" aria-label="Unit" />
				<Button type="button" variant="ghost" size="icon" aria-label="Remove ingredient" onclick={() => removeIngredient(i)}>
					<X class="size-4" />
				</Button>
			</div>
		{/each}
		<Button type="button" variant="outline" size="sm" class="w-fit" onclick={addIngredient}>
			<Plus class="size-4" /> Add ingredient
		</Button>
	</div>

	<div class="flex flex-col gap-2">
		<span class="text-sm font-medium">Steps</span>
		{#each steps as _, i (i)}
			<div class="flex items-start gap-2">
				<span class="mt-2.5 w-5 shrink-0 text-sm text-muted-foreground" aria-hidden="true">{i + 1}.</span>
				<Input bind:value={steps[i]} placeholder="Describe this step" class="flex-1" aria-label="Step {i + 1}" />
				<Button type="button" variant="ghost" size="icon" aria-label="Remove step" onclick={() => removeStep(i)}>
					<X class="size-4" />
				</Button>
			</div>
		{/each}
		<Button type="button" variant="outline" size="sm" class="w-fit" onclick={addStep}>
			<Plus class="size-4" /> Add step
		</Button>
	</div>

	{#if error}
		<p class="text-sm text-destructive" role="alert">{error}</p>
	{/if}

	<div class="flex gap-2">
		<Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
		<Button type="button" variant="outline" onclick={onCancel} disabled={saving}>Cancel</Button>
	</div>
</form>
