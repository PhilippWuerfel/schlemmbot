import { z } from 'zod';
import { LOCALES } from '$lib/i18n/locales';

/**
 * Input validator for the ingredient autocomplete query. `locale` decides which
 * name column leads the ranking; `limit` is capped so a client can't ask for the
 * whole table.
 */
export const ingredientSearchInput = z.object({
	term: z.string().max(100),
	locale: z.enum(LOCALES),
	limit: z.number().int().min(1).max(20).optional()
});

export type IngredientSearchInput = z.infer<typeof ingredientSearchInput>;
