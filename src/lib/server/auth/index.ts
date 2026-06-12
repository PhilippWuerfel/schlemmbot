// Better Auth server instance (ADR 0004): email+password + email verification (soft gate, ADR 0010); passkeys deferred.

import { betterAuth } from 'better-auth';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { prismaNextAdapter } from './adapter';
import { mailer } from '$lib/server/email';
import { renderVerificationEmail } from '$lib/server/email/templates/verification';
import { renderPasswordResetEmail } from '$lib/server/email/templates/password-reset';
import { resolveLocale } from '$lib/i18n/locales';

export const auth = betterAuth({
	database: prismaNextAdapter,
	emailAndPassword: {
		enabled: true,
		sendResetPassword: async ({ user, url }, request) => {
			const locale = resolveLocale(request?.headers.get('accept-language') ?? null);
			await mailer.send(renderPasswordResetEmail(user, url, locale));
		},
		resetPasswordTokenExpiresIn: 60 * 60, // 1h — Better Auth's default, made explicit
		// A reset proves inbox control, not session control: evict everything.
		revokeSessionsOnPasswordReset: true
	},
	emailVerification: {
		sendOnSignUp: true,
		autoSignInAfterVerification: true,
		expiresIn: 60 * 60 * 24,
		sendVerificationEmail: async ({ user, url }, request) => {
			const locale = resolveLocale(request?.headers.get('accept-language') ?? null);
			await mailer.send(renderVerificationEmail(user, url, locale));
		}
	},
	// GDPR account deletion: password-verified /delete-user (no email flow).
	// App data is erased by the User FK cascade (see ADR 0005).
	user: {
		deleteUser: { enabled: true },
		// Single-step change: Better Auth sends one verification link to the NEW
		// address; clicking it applies + verifies the change. The CURRENT address is
		// alerted separately from the changeEmail action (detective control, not a
		// blocking confirmation) — see (app)/user/+page.server.ts.
		changeEmail: { enabled: true }
	},
	secret: process.env['BETTER_AUTH_SECRET'],
	baseURL: process.env['BETTER_AUTH_URL'],
	// lets api calls from form actions set the session cookie via SvelteKit
	plugins: [sveltekitCookies(getRequestEvent)]
});

export type Auth = typeof auth;
