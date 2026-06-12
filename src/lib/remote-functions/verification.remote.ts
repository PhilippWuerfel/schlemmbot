import { command, getRequestEvent } from '$app/server';
import { auth } from '$lib/server/auth';
import { requireUser } from '$lib/server/auth/requireUser';

export const resendVerification = command(async () => {
	const user = requireUser();
	await auth.api.sendVerificationEmail({
		body: { email: user.email },
		headers: getRequestEvent().request.headers
	});
});
