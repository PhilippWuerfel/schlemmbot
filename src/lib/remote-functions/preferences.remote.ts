import { command } from '$app/server';
import { preferencesInput } from '$lib/schemas/preferences';
import * as preferences from '$lib/server/models/userPreferences';
import { requireUser } from '$lib/server/auth/requireUser';

export const savePreferences = command(preferencesInput, (input) =>
	preferences.upsertForUser(requireUser().id, input)
);
