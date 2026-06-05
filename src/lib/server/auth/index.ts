// Better Auth server instance (ADR 0004): email+password only; passkeys deferred.

import { betterAuth } from 'better-auth';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { prismaNextAdapter } from './adapter';

export const auth = betterAuth({
	database: prismaNextAdapter,
	emailAndPassword: {
		enabled: true
	},
	// GDPR account deletion: password-verified /delete-user (no email flow).
	// App data is erased by the User FK cascade (see ADR 0005).
	user: {
		deleteUser: { enabled: true }
	},
	secret: process.env['BETTER_AUTH_SECRET'],
	baseURL: process.env['BETTER_AUTH_URL'],
	// lets api calls from form actions set the session cookie via SvelteKit
	plugins: [sveltekitCookies(getRequestEvent)]
});

export type Auth = typeof auth;
