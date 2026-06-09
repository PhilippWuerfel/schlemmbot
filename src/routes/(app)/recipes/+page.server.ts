import { listRecipesForUser } from '$lib/server/models/recipe';
import type { PageServerLoad } from './$types';

// The (app) guard already ensured locals.user; the model enforces ownership.
export const load: PageServerLoad = async ({ locals }) => {
	const recipes = await listRecipesForUser(locals.user!.id);
	return { recipes };
};
