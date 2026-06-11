import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Logged-in users skip the landing and go straight to the app; logged-out
// visitors get the branded landing.
export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) throw redirect(307, '/recipes');
	return {};
};
