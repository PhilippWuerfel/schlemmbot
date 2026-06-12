import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '$lib/server/auth';
import { translate } from '$lib/i18n/translate';
import { resetPasswordInput } from '$lib/schemas/account';
import type { MessageKey } from '$lib/i18n/messages';
import type { PageServerLoad, Actions } from './$types';

// Better Auth's emailed link hits /api/auth/reset-password/:token, which
// redirects here as /reset-password?token=… — the token rides along as a
// hidden form field. Landing without one means a stale/hand-typed URL.
export const load: PageServerLoad = ({ url }) => {
	return { token: url.searchParams.get('token') ?? '' };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const data = await request.formData();
		const token = String(data.get('token') ?? '');
		if (!token) {
			return fail(400, { error: translate(locals.locale, 'reset_invalid_token') });
		}
		const parsed = resetPasswordInput.safeParse({
			newPassword: data.get('newPassword') ?? '',
			confirmPassword: data.get('confirmPassword') ?? ''
		});
		if (!parsed.success) {
			const key = parsed.error.issues[0]?.message as MessageKey;
			return fail(400, { error: translate(locals.locale, key) });
		}

		try {
			await auth.api.resetPassword({
				body: { newPassword: parsed.data.newPassword, token },
				headers: request.headers
			});
		} catch (error) {
			if (error instanceof APIError) {
				// Most common failure is an expired/invalid token; show the localized
				// hint with a path back to requesting a fresh link.
				return fail(400, { error: translate(locals.locale, 'reset_invalid_token') });
			}
			throw error;
		}
		throw redirect(303, '/login?reset=1');
	}
};
