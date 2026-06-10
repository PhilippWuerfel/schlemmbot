import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '$lib/server/auth';
import { getForUser } from '$lib/server/models/userPreferences';
import { setLocaleCookie } from '$lib/i18n/cookie';
import { translate } from '$lib/i18n/translate';
import type { Actions } from './$types';

export const actions: Actions = {
    default: async ({ request, cookies, locals }) => {
        const data = await request.formData();
        const email = data.get('email');
        const password = data.get('password');

        if (typeof email !== 'string' || typeof password !== 'string') {
            return fail(400, { error: translate(locals.locale, 'auth_credentials_required') });
        }
        let userId: string | undefined;
        try {
            const result = await auth.api.signInEmail({
                body: { email, password }
            });
            userId = result?.user?.id;
        } catch (error) {
            if (error instanceof APIError) {
                return fail(400, { error: error.message });
            }
            throw error;
        }
        // Reconcile the SSR cookie with the durable DB record: a returning user gets
        // their saved language on the next request, even on a fresh browser. If they
        // never set one, the cookie/Accept-Language fallback in hooks.server.ts stands.
        if (userId) {
            const prefs = await getForUser(userId);
            if (prefs?.language) setLocaleCookie(cookies, prefs.language);
        }
        throw redirect(303, '/');
    },
};