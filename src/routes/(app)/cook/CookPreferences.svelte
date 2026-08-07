<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Select from '$lib/components/ui/select';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { MessageKey } from '$lib/i18n/messages';
	import { DIETARY_OPTIONS, TIME_BUDGET_OPTIONS } from '$lib/schemas/preferences';
	import type { Dietary, TimeBudget } from '$lib/preferences/types';
	import ExcludedIngredientsField from '$lib/preferences/ExcludedIngredientsField.svelte';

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
		pescetarian: 'dietary_pescetarian',
		vegetarian: 'dietary_vegetarian',
		vegan: 'dietary_vegan'
	};
	const TIME_BUDGET_LABEL: Record<TimeBudget, MessageKey> = {
		quick: 'time_budget_quick',
		normal: 'time_budget_normal',
		extended: 'time_budget_extended'
	};

</script>

<div class="grid gap-4 md:grid-cols-3">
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

<div class="mt-4">
	<ExcludedIngredientsField
		id="cookExcludedIngredient"
		bind:excludedIngredients
		invalid={invalidField === 'excludedIngredients'}
		errorId="cook-preferences-error"
	/>
</div>
