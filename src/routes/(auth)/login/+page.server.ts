import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '$lib/server/auth';
import { getForUser } from '$lib/server/models/userPreferences';
import { setLocaleCookie } from '$lib/i18n/cookie';
import { translate } from '$lib/i18n/translate';
import { loginInput } from '$lib/schemas/account';
import { safeNextPath } from '$lib/server/auth/next';
import type { MessageKey } from '$lib/i18n/messages';
import type { Actions } from './$types';

export const actions: Actions = {
    default: async ({ request, cookies, locals, url }) => {
        const data = await request.formData();
        // Server is the gate: re-validate even though the client checks too.
        const parsed = loginInput.safeParse({
            email: data.get('email') ?? '',
            password: data.get('password') ?? ''
        });
        if (!parsed.success) {
            const key = parsed.error.issues[0]?.message as MessageKey;
            return fail(400, { error: translate(locals.locale, key) });
        }
        const { email, password } = parsed.data;

		let userId: string;
        try {
            const result = await auth.api.signInEmail({
                body: { email, password }
            });
			if (!result?.user?.id) throw new Error('Better Auth sign-in succeeded without a user id');
			userId = result.user.id;
        } catch (error) {
            if (error instanceof APIError) {
                return fail(400, { error: error.message });
            }
            throw error;
        }
        // Reconcile the SSR cookie with the durable DB record: a returning user gets
        // their saved language on the next request, even on a fresh browser. If they
        // never set one, the cookie/Accept-Language fallback in hooks.server.ts stands.
		const prefs = await getForUser(userId);
		if (prefs?.language) setLocaleCookie(cookies, prefs.language);
		throw redirect(303, safeNextPath(url.searchParams.get('next')));
    },
};
