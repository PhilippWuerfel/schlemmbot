import { command } from '$app/server';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { recipeEditInput } from '$lib/schemas/recipe';
import { requireUser } from '$lib/server/auth/requireUser';
import * as recipe from '$lib/server/models/recipe';

/**
 * Recipe management. Non-streaming, so they stay remote functions (only streaming
 * generation/chat use endpoints). All are owner-scoped via the model: a recipe the
 * user doesn't own surfaces as a clean 404, never a silent no-op.
 */
export const updateRecipe = command(
	z.object({ id: z.string().min(1), draft: recipeEditInput }),
	async ({ id, draft }) => {
		const updated = await recipe.updateRecipeForUser(requireUser().id, id, draft);
		if (!updated) error(404, 'Recipe not found');
		return updated;
	}
);

export const setRecipeFavorite = command(
	z.object({ id: z.string().min(1), isFavorite: z.boolean() }),
	async ({ id, isFavorite }) => {
		const updated = await recipe.setRecipeFavoriteForUser(requireUser().id, id, isFavorite);
		if (!updated) error(404, 'Recipe not found');
		return updated;
	}
);

export const deleteRecipe = command(z.string().min(1), async (id) => {
	const ok = await recipe.deleteRecipeForUser(requireUser().id, id);
	if (!ok) error(404, 'Recipe not found');
});
