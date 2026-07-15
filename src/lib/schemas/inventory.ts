import { z } from 'zod';

/**
 * Input validator for creating / updating an InventoryItem.
 *
 * One schema, shared by the client form and the server-side remote command
 * (decision #7) — a single source of truth for what a valid item looks like.
 */
export const inventoryItemInput = z.object({
	name: z.string().min(1, 'Name is required'),
	quantity: z.number().nonnegative().nullable().optional(),
	unit: z.string().trim().min(1).nullable().optional()
});

export type InventoryItemInput = z.infer<typeof inventoryItemInput>;

export const inventoryUpdateInput = inventoryItemInput.extend({
	id: z.string().min(1)
});

export type InventoryUpdateInput = z.infer<typeof inventoryUpdateInput>;

export const inventoryDeleteInput = z.object({ id: z.string().min(1) });

/**
 * Batch add, used by the fridge-photo review screen's "Add all" (ADR 0011): the
 * confirmed rows reuse the same per-item validator, so a scanned item is held to
 * exactly the same shape as a typed one. Capped to mirror the vision array cap.
 */
export const inventoryItemsInput = z.object({
	items: z.array(inventoryItemInput).min(1).max(40)
});

export type InventoryItemsInput = z.infer<typeof inventoryItemsInput>;
