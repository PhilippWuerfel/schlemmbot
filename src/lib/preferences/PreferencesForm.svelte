<script lang="ts">
	import * as Select from '$lib/components/ui/select';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { X } from '@lucide/svelte';
	import {
		preferencesInput,
		DIETARY_OPTIONS,
		TIME_BUDGET_OPTIONS
	} from '$lib/schemas/preferences';
	import { savePreferences } from '$lib/remote-functions/preferences.remote';
	import type { PreferencesDto } from './types';

	let { preferences }: { preferences: PreferencesDto | null } = $props();

	// svelte-ignore state_referenced_locally
	let dietary = $state(preferences?.dietary ?? '');
	// svelte-ignore state_referenced_locally
	let timeBudget = $state(preferences?.timeBudget ?? '');
	// number input binds to a number (or null when empty), not a string
	// svelte-ignore state_referenced_locally
	let householdSize = $state<number | null>(preferences?.householdSize ?? null);
	// svelte-ignore state_referenced_locally
	let allergies = $state<string[]>(preferences?.allergies ?? []);
	let allergyDraft = $state('');
	let error = $state<string | null>(null);
	let saved = $state(false);
	let saving = $state(false);

	function addAllergy() {
		const value = allergyDraft.trim();
		if (value && !allergies.includes(value)) allergies = [...allergies, value];
		allergyDraft = '';
	}

	function removeAllergy(value: string) {
		allergies = allergies.filter((a) => a !== value);
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		saved = false;
		const parsed = preferencesInput.safeParse({
			dietary: dietary === '' ? null : dietary,
			timeBudget: timeBudget === '' ? null : timeBudget,
			householdSize: householdSize === null ? null : Number(householdSize),
			allergies
		});
		if (!parsed.success) {
			error = parsed.error.issues[0]?.message ?? 'Invalid input';
			return;
		}
		saving = true;
		try {
			await savePreferences(parsed.data);
			saved = true;
		} catch {
			error = 'Could not save. Please try again.';
		} finally {
			saving = false;
		}
	}
</script>

<form class="flex flex-col gap-4" onsubmit={handleSubmit}>
	<div class="flex flex-col gap-1.5">
		<Label for="dietary">Dietary preference</Label>
		<Select.Root type="single" bind:value={dietary}>
			<Select.Trigger id="dietary" class="capitalize">{dietary || 'No preference'}</Select.Trigger>
			<Select.Content>
				<Select.Item value="">No preference</Select.Item>
				{#each DIETARY_OPTIONS as option (option)}
					<Select.Item value={option} class="capitalize">{option}</Select.Item>
				{/each}
			</Select.Content>
		</Select.Root>
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="timeBudget">Time budget</Label>
		<Select.Root type="single" bind:value={timeBudget}>
			<Select.Trigger id="timeBudget" class="capitalize"
				>{timeBudget || 'No preference'}</Select.Trigger
			>
			<Select.Content>
				<Select.Item value="">No preference</Select.Item>
				{#each TIME_BUDGET_OPTIONS as option (option)}
					<Select.Item value={option} class="capitalize">{option}</Select.Item>
				{/each}
			</Select.Content>
		</Select.Root>
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="householdSize">Household size</Label>
		<Input
			id="householdSize"
			type="number"
			inputmode="numeric"
			min="1"
			max="12"
			bind:value={householdSize}
			placeholder="2"
			class="w-28"
		/>
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="allergy">Allergies</Label>
		<div class="flex gap-2">
			<Input
				id="allergy"
				bind:value={allergyDraft}
				placeholder="e.g. peanuts"
				onkeydown={(e) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						addAllergy();
					}
				}}
			/>
			<Button type="button" variant="outline" onclick={addAllergy}>Add</Button>
		</div>
		{#if allergies.length > 0}
			<div class="flex flex-wrap gap-2 pt-1">
				{#each allergies as allergy (allergy)}
					<Badge variant="secondary" class="gap-1">
						{allergy}
						<button
							type="button"
							aria-label="Remove {allergy}"
							onclick={() => removeAllergy(allergy)}
							class="rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						>
							<X class="size-3" />
						</button>
					</Badge>
				{/each}
			</div>
		{/if}
	</div>

	{#if error}
		<p class="text-sm text-destructive">{error}</p>
	{/if}
	{#if saved}
		<p class="text-sm text-green-600">Preferences saved.</p>
	{/if}
	<Button type="submit" class="w-fit" disabled={saving}>
		{saving ? 'Saving…' : 'Save preferences'}
	</Button>
</form>
