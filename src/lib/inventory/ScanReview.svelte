<script lang="ts">
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { useI18n } from '$lib/i18n/context.svelte';
	import { addInventoryItems } from '$lib/remote-functions/inventory.remote';
	import ScanReviewRow from './ScanReviewRow.svelte';
	import { buildReviewRows, isValidQuantity, toInventoryItems } from './scan';
	import type { ReviewRow, ScanResult } from './types';

	type Props = { result: ScanResult; onclose: () => void; ondone: () => void };
	let { result, onclose, ondone }: Props = $props();

	const { t } = useI18n();

	// Seed editable rows once from the candidates; the parent remounts via {#key} per scan.
	// svelte-ignore state_referenced_locally
	let rows = $state<ReviewRow[]>(buildReviewRows(result.items, t('inventory_scan_count_unit')));

	let saving = $state(false);
	let error = $state<string | null>(null);

	const hasLow = $derived(rows.some((r) => r.confidence === 'low'));

	function remove(key: string) {
		rows = rows.filter((r) => r.key !== key);
	}

	function update(updated: ReviewRow) {
		rows = rows.map((row) => (row.key === updated.key ? updated : row));
	}

	async function addAll() {
		error = null;
		if (rows.some((row) => !isValidQuantity(row.quantity))) {
			error = t('form_quantity_nan');
			return;
		}

		const items = toInventoryItems(rows);

		if (items.length === 0) {
			onclose();
			return;
		}

		saving = true;
		try {
			await addInventoryItems({ items });
			ondone();
		} catch {
			error = t('inventory_scan_error');
		} finally {
			saving = false;
		}
	}
</script>

<Card.Root class="overflow-visible">
	<Card.Header>
		<div class="flex items-center gap-2">
			<Card.Title>{t('inventory_scan_review_title')}</Card.Title>
			{#if result.mock}
				<Badge variant="secondary">{t('inventory_scan_demo_badge')}</Badge>
			{/if}
		</div>
	</Card.Header>
	<Card.Content class="flex flex-col gap-3">
		{#if rows.length === 0}
			<p class="text-muted-foreground text-sm">{t('inventory_scan_empty')}</p>
		{:else}
			<p class="text-muted-foreground text-sm">{t('inventory_scan_hint')}</p>
			<ul class="flex flex-col divide-y rounded-lg border">
				{#each rows as row (row.key)}
					<ScanReviewRow {row} onChange={update} onRemove={() => remove(row.key)} />
				{/each}
			</ul>
			{#if hasLow}
				<p class="text-muted-foreground text-sm">{t('inventory_scan_low_hint')}</p>
			{/if}
		{/if}

		{#if error}
			<p class="text-destructive text-sm">{error}</p>
		{/if}

		<div class="flex justify-end gap-2">
			<Button type="button" variant="ghost" class="h-11" onclick={onclose}>{t('common_cancel')}</Button>
			<Button type="button" class="h-11" disabled={saving || rows.length === 0} onclick={addAll}>
				{saving ? t('inventory_scan_adding') : t('inventory_scan_add_all')}
			</Button>
		</div>
	</Card.Content>
</Card.Root>
