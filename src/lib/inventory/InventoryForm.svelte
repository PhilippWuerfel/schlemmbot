<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { inventoryItemInput, type InventoryItemInput } from '$lib/schemas/inventory';
	import type { InventoryItemDto } from './types';

	type Props = {
		item?: InventoryItemDto;
		submitLabel: string;
		onsubmit: (values: InventoryItemInput) => Promise<void>;
	};

	let { item, submitLabel, onsubmit }: Props = $props();

	// Seed editable fields from the item once; parents remount via {#key} to reset.
	// svelte-ignore state_referenced_locally
	let name = $state(item?.name ?? '');
	// svelte-ignore state_referenced_locally
	let quantity = $state(item?.quantity != null ? String(item.quantity) : '');
	// svelte-ignore state_referenced_locally
	let unit = $state(item?.unit ?? '');
	let error = $state<string | null>(null);
	let saving = $state(false);

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = null;

		// Parse quantity ourselves so we can give a clear message instead of the
		// schema's generic "nonnegative" error: accept a comma decimal separator
		// (common in de-DE) and reject non-numeric input up front.
		let quantityValue: number | null = null;
		const rawQuantity = quantity.trim();
		if (rawQuantity !== '') {
			quantityValue = Number(rawQuantity.replace(',', '.'));
			if (Number.isNaN(quantityValue)) {
				error = 'Quantity must be a number.';
				return;
			}
		}

		const parsed = inventoryItemInput.safeParse({
			name: name.trim(),
			quantity: quantityValue,
			unit: unit.trim() === '' ? null : unit.trim()
		});
		if (!parsed.success) {
			error = parsed.error.issues[0]?.message ?? 'Invalid input';
			return;
		}
		saving = true;
		try {
			await onsubmit(parsed.data);
		} catch {
			error = 'Could not save. Please try again.';
		} finally {
			saving = false;
		}
	}
</script>

<form class="flex flex-col gap-3" onsubmit={handleSubmit}>
	<div class="flex flex-col gap-1.5">
		<Label for="inv-name">Name</Label>
		<Input id="inv-name" bind:value={name} required placeholder="e.g. tomatoes" />
	</div>
	<div class="flex gap-3">
		<div class="flex min-w-0 flex-1 flex-col gap-1.5">
			<Label for="inv-quantity">Quantity</Label>
			<Input id="inv-quantity" bind:value={quantity} inputmode="decimal" placeholder="200" />
		</div>
		<div class="flex min-w-0 flex-1 flex-col gap-1.5">
			<Label for="inv-unit">Unit</Label>
			<Input id="inv-unit" bind:value={unit} placeholder="g" />
		</div>
	</div>
	{#if error}
		<p class="text-sm text-destructive">{error}</p>
	{/if}
	<Button type="submit" disabled={saving}>{saving ? 'Saving…' : submitLabel}</Button>
</form>
