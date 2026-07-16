<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { inventoryItemInput, type InventoryItemInput } from '$lib/schemas/inventory';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { InventoryItemDto } from './types';

	type Props = {
		item?: InventoryItemDto;
		submitLabel: string;
		onsubmit: (values: InventoryItemInput) => Promise<void>;
	};

	let { item, submitLabel, onsubmit }: Props = $props();

	const { t } = useI18n();

	// Seed editable fields from the item once; parents remount via {#key} to reset.
	// svelte-ignore state_referenced_locally
	let name = $state(item?.name ?? '');
	// svelte-ignore state_referenced_locally
	let quantity = $state(item?.quantity != null ? String(item.quantity) : '');
	// svelte-ignore state_referenced_locally
	let unit = $state(item?.unit ?? '');
	let error = $state<string | null>(null);
	let saving = $state(false);
	let invalidField = $state<string | null>(null);

	function showValidationError(field: string, message: string) {
		invalidField = field;
		error = message;
		queueMicrotask(() => document.getElementById(`inv-${field}`)?.focus());
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		invalidField = null;

		// Parse quantity ourselves so we can give a clear message instead of the
		// schema's generic "nonnegative" error: accept a comma decimal separator
		// (common in de-DE) and reject non-numeric input up front.
		let quantityValue: number | null = null;
		const rawQuantity = quantity.trim();
		if (rawQuantity !== '') {
			quantityValue = Number(rawQuantity.replace(',', '.'));
			if (Number.isNaN(quantityValue)) {
				showValidationError('quantity', t('form_quantity_nan'));
				return;
			}
		}

		const parsed = inventoryItemInput.safeParse({
			name: name.trim(),
			quantity: quantityValue,
			unit: unit.trim() === '' ? null : unit.trim()
		});
		if (!parsed.success) {
			const field = String(parsed.error.issues[0]?.path[0] ?? '');
			showValidationError(
				field,
				field === 'name'
					? t('form_name_required')
					: field === 'quantity'
					? t('form_quantity_nonnegative')
					: t('common_invalid_input')
			);
			return;
		}
		saving = true;
		try {
			await onsubmit(parsed.data);
		} catch {
			error = t('common_could_not_save');
		} finally {
			saving = false;
		}
	}
</script>

<form class="flex flex-col gap-3" onsubmit={handleSubmit}>
	<div class="flex flex-col gap-1.5">
		<Label for="inv-name">{t('form_name')}</Label>
		<Input
			id="inv-name"
			bind:value={name}
			required
			placeholder={t('form_name_placeholder')}
			aria-invalid={invalidField === 'name'}
			aria-describedby={invalidField === 'name' ? 'inventory-form-error' : undefined}
		/>
	</div>
	<div class="flex gap-3">
		<div class="flex min-w-0 flex-1 flex-col gap-1.5">
			<Label for="inv-quantity">{t('form_quantity')}</Label>
			<Input
				id="inv-quantity"
				bind:value={quantity}
				inputmode="decimal"
				placeholder="200"
				aria-invalid={invalidField === 'quantity'}
				aria-describedby={invalidField === 'quantity' ? 'inventory-form-error' : undefined}
			/>
		</div>
		<div class="flex min-w-0 flex-1 flex-col gap-1.5">
			<Label for="inv-unit">{t('form_unit')}</Label>
			<Input id="inv-unit" bind:value={unit} placeholder="g" />
		</div>
	</div>
	{#if error}
		<p id="inventory-form-error" class="text-sm text-destructive" role="alert">{error}</p>
	{/if}
	<Button type="submit" disabled={saving}>{saving ? t('common_saving') : submitLabel}</Button>
</form>
