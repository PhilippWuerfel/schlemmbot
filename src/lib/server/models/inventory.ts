import type { InventoryItemDto } from '$lib/inventory/types';
import type { InventoryItemInput } from '$lib/schemas/inventory';
import { db } from '../db';
import { ownedInventoryItem } from './owner-scope';

const SELECT = ['id', 'name', 'quantity', 'unit'] as const;

export async function listForUser(userId: string): Promise<InventoryItemDto[]> {
	return db.orm.InventoryItem.select(...SELECT)
		.where((i) => i.userId.eq(userId))
		.orderBy((i) => i.name.asc())
		.all();
}

export async function createForUser(
	userId: string,
	input: InventoryItemInput
): Promise<InventoryItemDto> {
	// App-supplied id, matching the repo convention (no DB default).
	return db.orm.InventoryItem.select(...SELECT).create({
		id: crypto.randomUUID(),
		userId,
		name: input.name,
		quantity: input.quantity ?? null,
		unit: input.unit ?? null,
		ingredientId: input.ingredientId ?? null
	});
}

// Matches both id and userId; returns null if nothing matched.
export async function updateForUser(
	userId: string,
	id: string,
	patch: InventoryItemInput
): Promise<InventoryItemDto | null> {
	const row = await ownedInventoryItem(userId, id)
		.select(...SELECT)
		.update({
			name: patch.name,
			quantity: patch.quantity ?? null,
			unit: patch.unit ?? null,
			ingredientId: patch.ingredientId ?? null
		});
	return row ?? null;
}

/** Delete scoped to both id and userId; returns whether a row was removed. */
export async function deleteForUser(userId: string, id: string): Promise<boolean> {
	const row = await ownedInventoryItem(userId, id).select('id').delete();
	return row != null;
}
