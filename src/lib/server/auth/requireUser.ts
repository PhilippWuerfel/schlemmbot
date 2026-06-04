import { getRequestEvent } from '$app/server';
import { error } from '@sveltejs/kit';

/**
 * The auth boundary for remote functions: the `(app)` layout guard does not run
 * for them, so each remote function resolves the signed-in user here (or 401s).
 * Returns the non-null user from request locals.
 */
export function requireUser() {
	const { locals } = getRequestEvent();
	if (!locals.user) error(401, 'Not signed in');
	return locals.user;
}
