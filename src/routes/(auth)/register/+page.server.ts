import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '$lib/server/auth';
import { translate } from '$lib/i18n/translate';
import type { Actions } from './$types';

export const actions: Actions = {
    default: async ({ request, locals }) => {
        const data = await request.formData();
        const email = data.get('email');
        const password = data.get('password');
        const name = data.get('name');

        if (typeof email !== 'string' || typeof password !== 'string' || typeof name !== 'string') {
            return fail(400, { error: translate(locals.locale, 'auth_register_required') });
        }
        try {
            await auth.api.signUpEmail({
                body: { email, password, name }
            });
        } catch (error) {
            if (error instanceof APIError) {
                return fail(400, { error: error.message });
            }
            throw error;
        }
        throw redirect(303, '/');
    },
};