<script lang="ts">
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Camera, Loader2, Pencil, Trash2 } from '@lucide/svelte';
	import InventoryForm from '$lib/inventory/InventoryForm.svelte';
	import SmartIngredientInput from '$lib/inventory/SmartIngredientInput.svelte';
	import ScanReview from '$lib/inventory/ScanReview.svelte';
	import { scanImage } from '$lib/inventory/scan';
	import type { InventoryItemDto, ScanResult } from '$lib/inventory/types';
	import { formatQuantity } from '$lib/format';
	import { useI18n } from '$lib/i18n/context.svelte';
	import {
		listInventory,
		addInventoryItem,
		updateInventoryItem,
		deleteInventoryItem
	} from '$lib/remote-functions/inventory.remote';

	const { t } = useI18n();

	const items = listInventory();

	let editing = $state<InventoryItemDto | null>(null);
	let deletingId = $state<string | null>(null);
	let deleteError = $state<string | null>(null);

	const formatQty = (item: InventoryItemDto) => formatQuantity(item.quantity, item.unit);

	async function onDelete(id: string) {
		if (deletingId !== null) return;
		deletingId = id;
		deleteError = null;
		try {
			await deleteInventoryItem({ id });
		} catch {
			deleteError = t('inventory_delete_error');
		} finally {
			deletingId = null;
		}
	}

	// Fridge-photo scan (ADR 0011): a second on-ramp alongside the typed quick-add. The
	// file input opens the rear camera on mobile (capture) or a picker on desktop; the
	// chosen photo is downscaled + sent to /inventory/scan, and the candidates open a
	// review list. The typed SmartIngredientInput flow above is untouched.
	let fileInput = $state<HTMLInputElement | null>(null);
	let scanning = $state(false);
	let scanError = $state<string | null>(null);
	let review = $state<ScanResult | null>(null);

	async function onFileSelected(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // allow re-picking the same file
		if (!file) return;
		scanning = true;
		scanError = null;
		try {
			review = await scanImage(file);
		} catch {
			scanError = t('inventory_scan_error');
		} finally {
			scanning = false;
		}
	}
</script>

<div class="flex flex-col gap-6">
	<h1 class="text-2xl font-semibold tracking-tight md:text-3xl">{t('inventory_title')}</h1>

	<div class="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2">
		<!-- overflow-visible so the autocomplete dropdown isn't clipped by the card -->
		<Card.Root class="min-w-0 overflow-visible">
			<Card.Header>
				<Card.Title>{t('inventory_add_item')}</Card.Title>
			</Card.Header>
			<Card.Content>
				<SmartIngredientInput
					submitLabel={t('inventory_add_item_button')}
					onsubmit={async (values) => {
						await addInventoryItem(values);
					}}
				/>

				<div class="mt-4 flex flex-col gap-2 border-t pt-4">
					<input
						bind:this={fileInput}
						type="file"
						accept="image/*"
						capture="environment"
						class="hidden"
						onchange={onFileSelected}
					/>
					<Button
						type="button"
						variant="outline"
						class="w-full min-w-0 whitespace-normal text-center"
						disabled={scanning}
						onclick={() => fileInput?.click()}
					>
						{#if scanning}
							<Loader2 class="size-4 animate-spin" aria-hidden="true" />
							{t('inventory_scan_scanning')}
						{:else}
							<Camera class="size-4" aria-hidden="true" />
							{t('inventory_scan_button')}
						{/if}
					</Button>
					{#if scanError}
						<p class="text-destructive text-sm">{scanError}</p>
					{/if}
				</div>
			</Card.Content>
		</Card.Root>

		<section class="flex min-w-0 flex-col gap-2">
			<h2 class="text-lg font-semibold">{t('inventory_your_pantry')}</h2>
			{#if deleteError}
				<p class="text-destructive text-sm" role="alert">{deleteError}</p>
			{/if}
			{#if items.loading && !items.current}
				<p class="text-muted-foreground">{t('common_loading')}</p>
			{:else if (items.current ?? []).length === 0}
				<p class="text-muted-foreground">{t('inventory_empty')}</p>
			{:else}
				<ul class="flex flex-col divide-y rounded-lg border">
					{#each items.current ?? [] as item (item.id)}
						<li class="flex items-center gap-3 p-3">
							<div class="min-w-0 flex-1">
								<p class="truncate font-medium">{item.name}</p>
								{#if formatQty(item)}
									<p class="text-sm text-muted-foreground">{formatQty(item)}</p>
								{/if}
							</div>
							<Button
								variant="ghost"
								size="icon"
								aria-label={t('inventory_edit_aria', { name: item.name })}
								onclick={() => (editing = item)}
							>
								<Pencil class="size-4" />
							</Button>
							<Button
								variant="ghost"
								size="icon"
								disabled={deletingId !== null}
								aria-label={t('inventory_delete_aria', { name: item.name })}
								onclick={() => onDelete(item.id)}
							>
								<Trash2 class="size-4" />
							</Button>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	{#if review}
		{#key review}
			<ScanReview
				result={review}
				onclose={() => (review = null)}
				ondone={() => (review = null)}
			/>
		{/key}
	{/if}
</div>

<Sheet.Root open={editing != null} onOpenChange={(open) => (editing = open ? editing : null)}>
	<Sheet.Content side="bottom" class="mx-auto max-w-3xl">
		<Sheet.Header>
			<Sheet.Title>{t('inventory_edit_item')}</Sheet.Title>
		</Sheet.Header>
		<div class="px-4 pb-4">
			{#if editing}
				{#key editing.id}
					<InventoryForm
						item={editing}
						submitLabel={t('common_save_changes')}
						onsubmit={async (values) => {
							await updateInventoryItem({ id: editing!.id, ...values });
							editing = null;
						}}
					/>
				{/key}
			{/if}
		</div>
	</Sheet.Content>
</Sheet.Root>
