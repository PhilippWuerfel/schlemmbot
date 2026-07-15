import { error } from '@sveltejs/kit';
import { getForUser, getSharedRecipe } from '$lib/server/models/recipeShare';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const recipe = await getSharedRecipe(params.token);
	if (!recipe) throw error(404, 'Recipe not found');

	const viewer = !locals.user
		? 'anonymous'
		: (await getForUser(locals.user.id, recipe.id))
			? 'owner'
			: 'visitor';
	return { recipe, viewer };
};
