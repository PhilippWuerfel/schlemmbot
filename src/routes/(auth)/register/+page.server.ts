import { fail, redirect } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth } from '$lib/server/auth';
import { translate } from '$lib/i18n/translate';
import { registerInput } from '$lib/schemas/account';
import { safeNextPath } from '$lib/server/auth/next';
import type { MessageKey } from '$lib/i18n/messages';
import type { Actions } from './$types';

export const actions: Actions = {
    default: async ({ request, locals, url }) => {
        const data = await request.formData();
        // Server is the gate: re-validate even though the client checks too.
        const parsed = registerInput.safeParse({
            name: data.get('name') ?? '',
            email: data.get('email') ?? '',
            password: data.get('password') ?? '',
            confirmPassword: data.get('confirmPassword') ?? ''
        });
        if (!parsed.success) {
            const key = parsed.error.issues[0]?.message as MessageKey;
            return fail(400, { error: translate(locals.locale, key) });
        }
        const { name, email, password } = parsed.data;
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
		throw redirect(303, safeNextPath(url.searchParams.get('next')));
    },
};
