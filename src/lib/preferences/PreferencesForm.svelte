<script lang="ts">
	import * as Select from '$lib/components/ui/select';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Plus, X } from '@lucide/svelte';
	import {
		preferencesInput,
		DIETARY_OPTIONS,
		MAX_EXCLUDED_INGREDIENTS,
		MAX_EXCLUDED_INGREDIENT_LENGTH,
		TIME_BUDGET_OPTIONS
	} from '$lib/schemas/preferences';
	import { savePreferences } from '$lib/remote-functions/preferences.remote';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { MessageKey } from '$lib/i18n/messages';
	import type { Dietary, TimeBudget, PreferencesDto } from './types';

	let { preferences }: { preferences: PreferencesDto | null } = $props();

	const { t } = useI18n();

	// Translate the enum-like option values for display; the stored value stays the
	// English key (it's a DB enum, not user-facing text).
	const DIETARY_LABEL: Record<Dietary, MessageKey> = {
		omnivore: 'dietary_omnivore',
		vegetarian: 'dietary_vegetarian',
		vegan: 'dietary_vegan'
	};
	const TIME_BUDGET_LABEL: Record<TimeBudget, MessageKey> = {
		quick: 'time_budget_quick',
		normal: 'time_budget_normal',
		extended: 'time_budget_extended'
	};

	// svelte-ignore state_referenced_locally
	let dietary = $state(preferences?.dietary ?? '');
	// svelte-ignore state_referenced_locally
	let timeBudget = $state(preferences?.timeBudget ?? '');
	// number input binds to a number (or null when empty), not a string
	// svelte-ignore state_referenced_locally
	let householdSize = $state<number | null>(preferences?.householdSize ?? null);
	// svelte-ignore state_referenced_locally
	let excludedIngredients = $state<string[]>(preferences?.excludedIngredients ?? []);
	let excludedIngredientDraft = $state('');
	let error = $state<string | null>(null);
	let saved = $state(false);
	let saving = $state(false);
	let invalidField = $state<string | null>(null);

	function addExcludedIngredient() {
		const value = excludedIngredientDraft.trim();
		if (value && !excludedIngredients.includes(value)) {
			excludedIngredients = [...excludedIngredients, value];
		}
		excludedIngredientDraft = '';
	}

	function removeExcludedIngredient(value: string) {
		excludedIngredients = excludedIngredients.filter((ingredient) => ingredient !== value);
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		invalidField = null;
		saved = false;
		const parsed = preferencesInput.safeParse({
			dietary: dietary === '' ? null : dietary,
			timeBudget: timeBudget === '' ? null : timeBudget,
			householdSize: householdSize == null ? null : Number(householdSize),
			excludedIngredients
		});
		if (!parsed.success) {
			const field = String(parsed.error.issues[0]?.path[0] ?? '');
			invalidField = field;
			error =
				field === 'householdSize'
					? t('pref_household_invalid')
					: t('common_invalid_input');
			queueMicrotask(() => document.getElementById(field)?.focus());
			return;
		}
		saving = true;
		try {
			await savePreferences(parsed.data);
			saved = true;
		} catch {
			error = t('common_could_not_save');
		} finally {
			saving = false;
		}
	}
</script>

<form class="flex flex-col gap-4" onsubmit={handleSubmit}>
	<div class="flex flex-col gap-1.5">
		<Label for="dietary">{t('pref_dietary')}</Label>
		<Select.Root type="single" bind:value={dietary}>
			<Select.Trigger id="dietary"
				>{dietary ? t(DIETARY_LABEL[dietary as Dietary]) : t('pref_no_preference')}</Select.Trigger
			>
			<Select.Content>
				<Select.Item value="">{t('pref_no_preference')}</Select.Item>
				{#each DIETARY_OPTIONS as option (option)}
					<Select.Item value={option}>{t(DIETARY_LABEL[option])}</Select.Item>
				{/each}
			</Select.Content>
		</Select.Root>
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="timeBudget">{t('pref_time_budget')}</Label>
		<Select.Root type="single" bind:value={timeBudget}>
			<Select.Trigger id="timeBudget"
				>{timeBudget
					? t(TIME_BUDGET_LABEL[timeBudget as TimeBudget])
					: t('pref_no_preference')}</Select.Trigger
			>
			<Select.Content>
				<Select.Item value="">{t('pref_no_preference')}</Select.Item>
				{#each TIME_BUDGET_OPTIONS as option (option)}
					<Select.Item value={option}>{t(TIME_BUDGET_LABEL[option])}</Select.Item>
				{/each}
			</Select.Content>
		</Select.Root>
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="householdSize">{t('pref_household')}</Label>
		<Input
			id="householdSize"
			type="number"
			inputmode="numeric"
			min="1"
			max="12"
			bind:value={householdSize}
			placeholder="2"
			class="w-28"
			aria-invalid={invalidField === 'householdSize'}
			aria-describedby={invalidField === 'householdSize' ? 'preferences-error' : undefined}
		/>
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="excludedIngredient">{t('pref_excluded_ingredients')}</Label>
		<div class="flex items-center gap-2">
			<Input
				id="excludedIngredient"
				bind:value={excludedIngredientDraft}
				placeholder={t('pref_excluded_ingredient_placeholder')}
				maxlength={MAX_EXCLUDED_INGREDIENT_LENGTH}
				class="h-11"
				onkeydown={(e) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						addExcludedIngredient();
					}
				}}
			/>
			<Button
				type="button"
				variant="outline"
				size="icon"
				class="size-11"
				disabled={excludedIngredients.length >= MAX_EXCLUDED_INGREDIENTS}
				aria-label={t('pref_add_excluded_ingredient')}
				onclick={addExcludedIngredient}
			>
				<Plus />
			</Button>
		</div>
		<p class="text-sm text-muted-foreground">{t('pref_excluded_ingredients_hint')}</p>
		{#if excludedIngredients.length > 0}
			<div class="flex flex-wrap gap-2 pt-1">
				{#each excludedIngredients as ingredient (ingredient)}
					<Badge variant="secondary" class="gap-1">
						{ingredient}
						<button
							type="button"
							aria-label={t('pref_remove_excluded_ingredient', { ingredient })}
							onclick={() => removeExcludedIngredient(ingredient)}
							class="inline-flex size-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-3"
						>
							<X class="size-3" />
						</button>
					</Badge>
				{/each}
			</div>
		{/if}
	</div>

	{#if error}
		<p id="preferences-error" class="text-sm text-destructive" role="alert">{error}</p>
	{/if}
	{#if saved}
		<p class="text-sm text-green-600">{t('pref_saved')}</p>
	{/if}
	<Button type="submit" class="w-fit" disabled={saving}>
		{saving ? t('common_saving') : t('pref_save')}
	</Button>
</form>
