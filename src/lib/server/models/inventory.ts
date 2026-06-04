import type { InventoryItemDto } from '$lib/inventory/types';
import type { InventoryItemInput } from '$lib/schemas/inventory';
import { db } from '../db';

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
	// We supply the id ourselves to match the repo convention (Recipe.id has no
	// DB default).
	return db.orm.InventoryItem.select(...SELECT).create({
		id: crypto.randomUUID(),
		userId,
		name: input.name,
		quantity: input.quantity ?? null,
		unit: input.unit ?? null
	});
}

/**
 * Update must match BOTH id and userId so one user can't mutate another's row.
 * Returns `null` if nothing matched (wrong id or wrong owner).
 */
export async function updateForUser(
	userId: string,
	id: string,
	patch: InventoryItemInput
): Promise<InventoryItemDto | null> {
	const row = await db.orm.InventoryItem.where((i) => i.id.eq(id))
		.where((i) => i.userId.eq(userId))
		.select(...SELECT)
		.update({
			name: patch.name,
			quantity: patch.quantity ?? null,
			unit: patch.unit ?? null
		});
	return row ?? null;
}

/** Delete scoped to both id and userId; returns whether a row was removed. */
export async function deleteForUser(userId: string, id: string): Promise<boolean> {
	const row = await db.orm.InventoryItem.where((i) => i.id.eq(id))
		.where((i) => i.userId.eq(userId))
		.select('id')
		.delete();
	return row != null;
}
