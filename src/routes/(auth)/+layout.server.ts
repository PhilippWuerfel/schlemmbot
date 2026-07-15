import { redirect } from '@sveltejs/kit';
import { safeNextPath } from '$lib/server/auth/next';
import type { LayoutServerLoad } from './$types';

// Keep already-signed-in users out of login/register; send them to the app.
export const load: LayoutServerLoad = ({ locals, url }) => {
	if (locals.user) throw redirect(303, safeNextPath(url.searchParams.get('next')));
	return {};
};
