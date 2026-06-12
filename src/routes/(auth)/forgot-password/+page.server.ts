import { fail } from '@sveltejs/kit';
import { auth } from '$lib/server/auth';
import { checkCooldown } from '$lib/server/throttle';
import { translate } from '$lib/i18n/translate';
import { forgotPasswordInput } from '$lib/schemas/account';
import type { MessageKey } from '$lib/i18n/messages';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, locals, getClientAddress }) => {
		const data = await request.formData();
		const parsed = forgotPasswordInput.safeParse({ email: data.get('email') ?? '' });
		if (!parsed.success) {
			const key = parsed.error.issues[0]?.message as MessageKey;
			return fail(400, { error: translate(locals.locale, key) });
		}
		const email = parsed.data.email.toLowerCase();

		// Unauthenticated endpoint that sends mail to an arbitrary address: throttle
		// per requester IP and per target address. Evaluate both (no short-circuit)
		// so a throttled email doesn't leave a half-consumed IP window.
		const ipAllowed = checkCooldown(`reset-ip:${getClientAddress()}`, 60_000);
		const emailAllowed = checkCooldown(`reset-email:${email}`, 60_000);
		if (!ipAllowed || !emailAllowed) {
			return fail(429, { error: translate(locals.locale, 'forgot_password_throttled') });
		}

		try {
			await auth.api.requestPasswordReset({
				body: { email, redirectTo: '/reset-password' },
				headers: request.headers
			});
		} catch (error) {
			// Anti-enumeration: the response must not differ for existing vs unknown
			// accounts, so failures are logged server-side and the UI stays generic.
			console.error('requestPasswordReset failed', error);
		}
		return { sent: true };
	}
};
