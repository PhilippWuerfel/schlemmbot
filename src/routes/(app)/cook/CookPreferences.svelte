<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Select from '$lib/components/ui/select';
	import * as Sheet from '$lib/components/ui/sheet';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { MessageKey } from '$lib/i18n/messages';
	import {
		DIETARY_OPTIONS,
		MAX_EXCLUDED_INGREDIENTS,
		MAX_EXCLUDED_INGREDIENT_LENGTH,
		TIME_BUDGET_OPTIONS
	} from '$lib/schemas/preferences';
	import type { Dietary, TimeBudget } from '$lib/preferences/types';
	import { X } from '@lucide/svelte';

	const INLINE_EXCLUDED_INGREDIENTS = 3;

	interface Props {
		dietary: Dietary | '';
		timeBudget: TimeBudget | '';
		householdSize: number | null;
		excludedIngredients: string[];
		invalidField?: string | null;
		onHouseholdBlur?: () => void;
	}

	let {
		dietary = $bindable(),
		timeBudget = $bindable(),
		householdSize = $bindable(),
		excludedIngredients = $bindable(),
		invalidField = null,
		onHouseholdBlur = () => {}
	}: Props = $props();

	const { t } = useI18n();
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

	let excludedIngredientDraft = $state('');
	let sheetOpen = $state(false);
	let visibleIngredients = $derived(excludedIngredients.slice(0, INLINE_EXCLUDED_INGREDIENTS));
	let hiddenIngredientCount = $derived(
		Math.max(0, excludedIngredients.length - INLINE_EXCLUDED_INGREDIENTS)
	);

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
</script>

<div class="grid gap-4 sm:grid-cols-3">
	<div class="flex min-w-0 flex-col gap-1.5">
		<Label for="cookHouseholdSize">{t('cook_preferences_servings')}</Label>
		<Input
			id="cookHouseholdSize"
			type="number"
			inputmode="numeric"
			min="1"
			max="12"
			bind:value={householdSize}
			placeholder="2"
			class="h-11"
			aria-invalid={invalidField === 'householdSize'}
			aria-describedby={invalidField === 'householdSize' ? 'cook-preferences-error' : undefined}
			onblur={onHouseholdBlur}
		/>
	</div>

	<div class="flex min-w-0 flex-col gap-1.5">
		<Label for="cookDietary">{t('pref_dietary')}</Label>
		<Select.Root type="single" bind:value={dietary}>
			<Select.Trigger id="cookDietary" class="h-11 w-full">
				{dietary ? t(DIETARY_LABEL[dietary]) : t('pref_no_preference')}
			</Select.Trigger>
			<Select.Content>
				<Select.Item value="">{t('pref_no_preference')}</Select.Item>
				{#each DIETARY_OPTIONS as option (option)}
					<Select.Item value={option}>{t(DIETARY_LABEL[option])}</Select.Item>
				{/each}
			</Select.Content>
		</Select.Root>
	</div>

	<div class="flex min-w-0 flex-col gap-1.5">
		<Label for="cookTimeBudget">{t('pref_time_budget')}</Label>
		<Select.Root type="single" bind:value={timeBudget}>
			<Select.Trigger id="cookTimeBudget" class="h-11 w-full">
				{timeBudget ? t(TIME_BUDGET_LABEL[timeBudget]) : t('pref_no_preference')}
			</Select.Trigger>
			<Select.Content>
				<Select.Item value="">{t('pref_no_preference')}</Select.Item>
				{#each TIME_BUDGET_OPTIONS as option (option)}
					<Select.Item value={option}>{t(TIME_BUDGET_LABEL[option])}</Select.Item>
				{/each}
			</Select.Content>
		</Select.Root>
	</div>
</div>

<div class="mt-4 flex flex-col gap-2">
	<Label for="cookExcludedIngredient">{t('pref_excluded_ingredients')}</Label>
	<div class="flex gap-2">
		<Input
			id="cookExcludedIngredient"
			bind:value={excludedIngredientDraft}
			placeholder={t('pref_excluded_ingredient_placeholder')}
			maxlength={MAX_EXCLUDED_INGREDIENT_LENGTH}
			class="h-11"
			aria-invalid={invalidField === 'excludedIngredients'}
			aria-describedby={invalidField === 'excludedIngredients' ? 'cook-preferences-error' : undefined}
			onkeydown={(event) => {
				if (event.key === 'Enter') {
					event.preventDefault();
					addExcludedIngredient();
				}
			}}
		/>
		<Button
			type="button"
			variant="outline"
			class="h-11 shrink-0"
			disabled={excludedIngredients.length >= MAX_EXCLUDED_INGREDIENTS}
			onclick={addExcludedIngredient}
		>
			{t('cook_preferences_add')}
		</Button>
	</div>

	{#if visibleIngredients.length > 0}
		<div class="flex flex-wrap items-center gap-2">
			{#each visibleIngredients as ingredient (ingredient)}
				<Badge variant="secondary" class="min-h-11 max-w-full gap-1 pl-3">
					<span class="max-w-40 truncate sm:max-w-56" title={ingredient}>{ingredient}</span>
					<button
						type="button"
						aria-label={t('pref_remove_excluded_ingredient', { ingredient })}
						onclick={() => removeExcludedIngredient(ingredient)}
						class="inline-flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					>
						<X class="size-4" aria-hidden="true" />
					</button>
				</Badge>
			{/each}
			{#if hiddenIngredientCount > 0}
				<Button type="button" variant="outline" class="h-11" onclick={() => (sheetOpen = true)}>
					{t('cook_preferences_more_excluded', { count: hiddenIngredientCount })}
				</Button>
			{/if}
		</div>
	{/if}
</div>

<Sheet.Root bind:open={sheetOpen}>
	<Sheet.Content
		side="bottom"
		showCloseButton={false}
		class="mx-auto max-h-[80dvh] max-w-2xl rounded-t-xl pb-[env(safe-area-inset-bottom)]"
	>
		<Sheet.Header>
			<Sheet.Title>{t('cook_preferences_all_excluded')}</Sheet.Title>
			<Sheet.Description>{t('pref_excluded_ingredients_hint')}</Sheet.Description>
		</Sheet.Header>
		<ul class="min-h-0 overflow-y-auto px-4">
			{#each excludedIngredients as ingredient (ingredient)}
				<li class="flex min-h-11 items-center gap-3 border-b py-1 last:border-b-0">
					<span class="min-w-0 flex-1 break-words">{ingredient}</span>
					<Button
						type="button"
						variant="ghost"
						class="size-11 shrink-0"
						aria-label={t('pref_remove_excluded_ingredient', { ingredient })}
						onclick={() => removeExcludedIngredient(ingredient)}
					>
						<X class="size-4" aria-hidden="true" />
					</Button>
				</li>
			{/each}
		</ul>
		<Sheet.Footer class="px-4">
			<Button type="button" class="h-11 w-full" onclick={() => (sheetOpen = false)}>
				{t('cook_preferences_done')}
			</Button>
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>
