import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '$lib/server/auth';
import { getForUser } from '$lib/server/models/userPreferences';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const preferences = await getForUser(locals.user!.id);
	return { preferences };
};

export const actions: Actions = {
	changePassword: async ({ request }) => {
		const data = await request.formData();
		const currentPassword = data.get('currentPassword');
		const newPassword = data.get('newPassword');
		if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
			return fail(400, { passwordError: 'Both fields are required.' });
		}
		if (newPassword.length < 8) {
			return fail(400, { passwordError: 'New password must be at least 8 characters.' });
		}
		try {
			await auth.api.changePassword({ body: { currentPassword, newPassword }, headers: request.headers });
		} catch (error) {
			if (error instanceof APIError) {
				return fail(400, { passwordError: error.message });
			}
			throw error;
		}
		return { passwordSuccess: true };
	},

	logout: async ({ request }) => {
		await auth.api.signOut({ headers: request.headers });
		throw redirect(303, '/login');
	}
};
