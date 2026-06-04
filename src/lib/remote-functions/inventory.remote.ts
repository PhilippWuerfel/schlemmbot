import { query, command, getRequestEvent } from '$app/server';
import { error } from '@sveltejs/kit';
import {
	inventoryItemInput,
	inventoryUpdateInput,
	inventoryDeleteInput
} from '$lib/schemas/inventory';
import * as inventory from '$lib/server/models/inventory';

function requireUser() {
	const { locals } = getRequestEvent();
	if (!locals.user) error(401, 'Not signed in');
	return locals.user;
}

export const listInventory = query(() => inventory.listForUser(requireUser().id));

export const addInventoryItem = command(inventoryItemInput, async (input) => {
	await inventory.createForUser(requireUser().id, input);
	return listInventory().refresh();
});

export const updateInventoryItem = command(inventoryUpdateInput, async ({ id, ...patch }) => {
	const updated = await inventory.updateForUser(requireUser().id, id, patch);
	if (!updated) error(404, 'Item not found');
	return listInventory().refresh();
});

export const deleteInventoryItem = command(inventoryDeleteInput, async ({ id }) => {
	await inventory.deleteForUser(requireUser().id, id);
	return listInventory().refresh();
});
