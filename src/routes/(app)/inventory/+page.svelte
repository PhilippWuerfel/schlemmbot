<script lang="ts">
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Pencil, Trash2 } from '@lucide/svelte';
	import InventoryForm from '$lib/inventory/InventoryForm.svelte';
	import SmartIngredientInput from '$lib/inventory/SmartIngredientInput.svelte';
	import type { InventoryItemDto } from '$lib/inventory/types';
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

	const formatQty = (item: InventoryItemDto) => formatQuantity(item.quantity, item.unit);
</script>

<div class="mx-auto flex max-w-3xl flex-col gap-6">
	<h1 class="text-2xl font-semibold">{t('inventory_title')}</h1>

	<!-- overflow-visible so the autocomplete dropdown isn't clipped by the card -->
	<Card.Root class="overflow-visible">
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
		</Card.Content>
	</Card.Root>

	<section class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">{t('inventory_your_pantry')}</h2>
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
							aria-label={t('inventory_delete_aria', { name: item.name })}
							onclick={() => deleteInventoryItem({ id: item.id })}
						>
							<Trash2 class="size-4" />
						</Button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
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
