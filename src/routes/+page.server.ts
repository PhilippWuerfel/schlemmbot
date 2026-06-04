import { redirect } from '@sveltejs/kit';
import { auth } from '$lib/server/auth';
import { listRecipesForUser } from '$lib/server/models/recipe';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) throw redirect(303, '/login');
	const recipes = await listRecipesForUser(locals.user.id);
	return { recipes };
};

export const actions: Actions = {
	logout: async ({ request }) => {
		await auth.api.signOut({ headers: request.headers });
		throw redirect(303, '/login');
	}
};
