import { query, command } from '$app/server';
import { error } from '@sveltejs/kit';
import {
	inventoryItemInput,
	inventoryItemsInput,
	inventoryUpdateInput,
	inventoryDeleteInput
} from '$lib/schemas/inventory';
import * as inventory from '$lib/server/models/inventory';
import { requireUser } from '$lib/server/auth/requireUser';

export const listInventory = query(() => inventory.listForUser(requireUser().id));

export const addInventoryItem = command(inventoryItemInput, async (input) => {
	await inventory.createForUser(requireUser().id, input);
	return listInventory().refresh();
});

// Batch add for the fridge-photo review screen's "Add all" (ADR 0011); the typed
// single-add path (addInventoryItem) is unchanged. Owner-scoped, one transaction.
export const addInventoryItems = command(inventoryItemsInput, async ({ items }) => {
	await inventory.createManyForUser(requireUser().id, items);
	return listInventory().refresh();
});

export const updateInventoryItem = command(inventoryUpdateInput, async ({ id, ...patch }) => {
	const updated = await inventory.updateForUser(requireUser().id, id, patch);
	if (!updated) error(404, 'Item not found');
	return listInventory().refresh();
});

export const deleteInventoryItem = command(inventoryDeleteInput, async ({ id }) => {
	const deleted = await inventory.deleteForUser(requireUser().id, id);
	if (!deleted) error(404, 'Item not found');
	return listInventory().refresh();
});
