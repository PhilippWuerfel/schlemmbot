import { query } from '$app/server';
import { ingredientSearchInput } from '$lib/schemas/ingredient';
import { requireUser } from '$lib/server/auth/requireUser';
import * as ingredient from '$lib/server/models/ingredient';

/**
 * Ingredient autocomplete. Session-gated like every remote function, but — unlike
 * the recipe/inventory functions — there is NO owner check: the Ingredient table
 * is global reference data owned by no user (ADR 0008). This is the one read that
 * is intentionally not user-scoped.
 */
export const searchIngredients = query(ingredientSearchInput, async ({ term, locale, limit }) => {
	requireUser();
	return ingredient.searchForTerm(term, locale, limit);
});
