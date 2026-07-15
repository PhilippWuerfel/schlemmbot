import type { InventoryItemDto } from '$lib/inventory/types';
import type { InventoryItemInput } from '$lib/schemas/inventory';
import { db } from '../db';
import { ownedInventoryItem } from './owner-scope';

const SELECT = ['id', 'name', 'quantity', 'unit'] as const;

export async function listForUser(userId: string): Promise<InventoryItemDto[]> {
	return db.orm.public.InventoryItem.select(...SELECT)
		.where((i) => i.userId.eq(userId))
		.orderBy((i) => i.name.asc())
		.all();
}

export async function createForUser(
	userId: string,
	input: InventoryItemInput
): Promise<InventoryItemDto> {
	// App-supplied id, matching the repo convention (no DB default).
	return db.orm.public.InventoryItem.select(...SELECT).create({
		id: crypto.randomUUID(),
		userId,
		name: input.name,
		quantity: input.quantity ?? null,
		unit: input.unit ?? null
	});
}

/**
 * Batch create for one owner (ADR 0011, fridge-photo "Add all"). Wrapped in a
 * transaction so a scan either lands completely or not at all — no half-saved list.
 * Each row goes through the same shape as `createForUser`.
 */
export async function createManyForUser(
	userId: string,
	items: InventoryItemInput[]
): Promise<InventoryItemDto[]> {
	return db.transaction(async (tx) => {
		const created: InventoryItemDto[] = [];
		for (const input of items) {
			const row = await tx.orm.public.InventoryItem.select(...SELECT).create({
				id: crypto.randomUUID(),
				userId,
				name: input.name,
				quantity: input.quantity ?? null,
				unit: input.unit ?? null
			});
			created.push(row);
		}
		return created;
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
			unit: patch.unit ?? null
		});
	return row ?? null;
}

/** Delete scoped to both id and userId; returns whether a row was removed. */
export async function deleteForUser(userId: string, id: string): Promise<boolean> {
	const row = await ownedInventoryItem(userId, id).select('id').delete();
	return row != null;
}
