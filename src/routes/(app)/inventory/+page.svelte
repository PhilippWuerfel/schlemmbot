<script lang="ts">
	import * as Sheet from '$lib/components/ui/sheet';
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Pencil, Trash2 } from '@lucide/svelte';
	import InventoryForm from '$lib/inventory/InventoryForm.svelte';
	import type { InventoryItemDto } from '$lib/inventory/types';
	import { formatQuantity } from '$lib/format';
	import {
		listInventory,
		addInventoryItem,
		updateInventoryItem,
		deleteInventoryItem
	} from '$lib/remote-functions/inventory.remote';

	const items = listInventory();

	let editing = $state<InventoryItemDto | null>(null);

	const formatQty = (item: InventoryItemDto) => formatQuantity(item.quantity, item.unit);
</script>

<div class="mx-auto flex max-w-3xl flex-col gap-6">
	<h1 class="text-2xl font-semibold">Inventory</h1>

	<Card.Root>
		<Card.Header>
			<Card.Title>Add an item</Card.Title>
		</Card.Header>
		<Card.Content>
			<InventoryForm
				submitLabel="Add item"
				onsubmit={async (values) => {
					await addInventoryItem(values);
				}}
			/>
		</Card.Content>
	</Card.Root>

	<section class="flex flex-col gap-2">
		<h2 class="text-lg font-semibold">Your pantry</h2>
		{#if items.loading && !items.current}
			<p class="text-muted-foreground">Loading…</p>
		{:else if (items.current ?? []).length === 0}
			<p class="text-muted-foreground">Nothing yet. Add your first item above.</p>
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
							aria-label="Edit {item.name}"
							onclick={() => (editing = item)}
						>
							<Pencil class="size-4" />
						</Button>
						<Button
							variant="ghost"
							size="icon"
							aria-label="Delete {item.name}"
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
			<Sheet.Title>Edit item</Sheet.Title>
		</Sheet.Header>
		<div class="px-4 pb-4">
			{#if editing}
				{#key editing.id}
					<InventoryForm
						item={editing}
						submitLabel="Save changes"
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
