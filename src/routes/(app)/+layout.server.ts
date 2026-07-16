import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

// One auth guard for every tab in the group.
export const load: LayoutServerLoad = ({ locals }) => {
	if (!locals.user) throw redirect(303, '/login');
	return {
		user: { id: locals.user.id, name: locals.user.name, email: locals.user.email },
		emailVerified: locals.user.emailVerified ?? false
	};
};
