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
	unit: z.string().trim().min(1).nullable().optional(),
	// Optional link to a canonical Ingredient (ADR 0008), set when the user picks
	// an autocomplete suggestion. Nullable so free-text custom items still work.
	ingredientId: z.string().min(1).nullable().optional()
});

export type InventoryItemInput = z.infer<typeof inventoryItemInput>;

export const inventoryUpdateInput = inventoryItemInput.extend({
	id: z.string().min(1)
});

export type InventoryUpdateInput = z.infer<typeof inventoryUpdateInput>;

export const inventoryDeleteInput = z.object({ id: z.string().min(1) });
