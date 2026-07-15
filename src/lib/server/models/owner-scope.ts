import { db } from '../db';

/**
 * Owner-scoped query starters. Every accessor here filters by BOTH `id` and
 * `userId`, so a caller cannot accidentally read or mutate another user's row —
 * the tenant-isolation invariant lives in one place instead of being
 * hand-written at each call site. Add a line here when a new owned model needs
 * by-id access rather than re-spelling the filter inline.
 */
export const ownedInventoryItem = (userId: string, id: string) =>
	db.orm.public.InventoryItem.where({ id, userId });

export const ownedRecipe = (userId: string, id: string) =>
	db.orm.public.Recipe.where({ id, userId });
