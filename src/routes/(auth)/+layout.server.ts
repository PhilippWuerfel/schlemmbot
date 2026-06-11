import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

// Keep already-signed-in users out of login/register; send them to the app.
export const load: LayoutServerLoad = ({ locals }) => {
	if (locals.user) throw redirect(303, '/recipes');
	return {};
};
