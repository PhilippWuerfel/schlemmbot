import { error } from '@sveltejs/kit';
import { getRecipeForUser } from '$lib/server/models/recipe';
import { getMessagesForRecipe } from '$lib/server/models/conversation';
import { getForUser as getShareForUser } from '$lib/server/models/recipeShare';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const userId = locals.user!.id;
	const recipe = await getRecipeForUser(userId, params.id);
	if (!recipe) throw error(404, 'Recipe not found');
	const messages = await getMessagesForRecipe(userId, params.id);
	const shareToken = await getShareForUser(userId, params.id);
	return { recipe, messages, shareToken };
};
