import { error } from '@sveltejs/kit';
import { getRecipeForUser } from '$lib/server/models/recipe';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const recipe = await getRecipeForUser(locals.user!.id, params.id);
	if (!recipe) throw error(404, 'Recipe not found');
	return { recipe };
};
