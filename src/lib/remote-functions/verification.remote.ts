import { command, getRequestEvent } from '$app/server';
import { error } from '@sveltejs/kit';
import { auth } from '$lib/server/auth';
import { requireUser } from '$lib/server/auth/requireUser';

// Server-side throttle: direct auth.api calls bypass Better Auth's HTTP rate
// limiter, so the banner's client cooldown alone would leave sends unmetered.
// In-memory per-user timestamps are enough for the single-node deploy.
const RESEND_COOLDOWN_MS = 60_000;
const lastSentByUser = new Map<string, number>();

export const resendVerification = command(async () => {
	const user = requireUser();
	const last = lastSentByUser.get(user.id);
	if (last !== undefined && Date.now() - last < RESEND_COOLDOWN_MS) {
		error(429, 'Too many requests');
	}
	lastSentByUser.set(user.id, Date.now());
	await auth.api.sendVerificationEmail({
		body: { email: user.email },
		headers: getRequestEvent().request.headers
	});
});
