import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '$lib/server/auth';
import { getForUser } from '$lib/server/models/userPreferences';
import { changePasswordInput, deleteAccountInput } from '$lib/schemas/account';
import { translate } from '$lib/i18n/translate';
import type { MessageKey } from '$lib/i18n/messages';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const preferences = await getForUser(locals.user!.id);
	return { preferences };
};

// The (app) layout guard runs on page loads, not before form actions, so each
// action re-checks the session itself (Better Auth also re-resolves it from the
// request headers).
export const actions: Actions = {
	changePassword: async ({ request, locals }) => {
		if (!locals.user)
			return fail(401, { passwordError: translate(locals.locale, 'account_not_signed_in') });

		const data = await request.formData();
		const parsed = changePasswordInput.safeParse({
			currentPassword: data.get('currentPassword') ?? '',
			newPassword: data.get('newPassword') ?? '',
			confirmPassword: data.get('confirmPassword') ?? ''
		});
		if (!parsed.success) {
			const key = parsed.error.issues[0]?.message as MessageKey;
			return fail(400, { passwordError: translate(locals.locale, key) });
		}
		const { currentPassword, newPassword } = parsed.data;

		try {
			await auth.api.changePassword({
				body: { currentPassword, newPassword },
				headers: request.headers
			});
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
	},

	deleteAccount: async ({ request, locals }) => {
		if (!locals.user)
			return fail(401, { deleteError: translate(locals.locale, 'account_not_signed_in') });

		const data = await request.formData();
		const parsed = deleteAccountInput.safeParse({ password: data.get('password') ?? '' });
		if (!parsed.success) {
			return fail(400, { deleteError: parsed.error.issues[0]?.message ?? 'Invalid input.' });
		}

		try {
			await auth.api.deleteUser({
				body: { password: parsed.data.password },
				headers: request.headers
			});
		} catch (error) {
			if (error instanceof APIError) {
				return fail(400, { deleteError: error.message });
			}
			throw error;
		}
		throw redirect(303, '/login?deleted=1');
	}
};
