import { command, getRequestEvent } from '$app/server';
import { error } from '@sveltejs/kit';
import { auth } from '$lib/server/auth';
import { requireUser } from '$lib/server/auth/requireUser';
import { checkCooldown } from '$lib/server/throttle';

export const resendVerification = command(async () => {
	const user = requireUser();
	// Server-side throttle — see $lib/server/throttle for why the client
	// cooldown alone is not enough.
	if (!checkCooldown(`resend-verification:${user.id}`, 60_000)) {
		error(429, 'Too many requests');
	}
	await auth.api.sendVerificationEmail({
		body: { email: user.email },
		headers: getRequestEvent().request.headers
	});
});
