import { command, getRequestEvent } from '$app/server';
import { error } from '@sveltejs/kit';
import { preferencesInput } from '$lib/schemas/preferences';
import * as preferences from '$lib/server/models/userPreferences';

function requireUser() {
	const { locals } = getRequestEvent();
	if (!locals.user) error(401, 'Not signed in');
	return locals.user;
}

export const savePreferences = command(preferencesInput, (input) =>
	preferences.upsertForUser(requireUser().id, input)
);
