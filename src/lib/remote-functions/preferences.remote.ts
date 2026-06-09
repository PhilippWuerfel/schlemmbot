import { command, getRequestEvent } from '$app/server';
import { z } from 'zod';
import { preferencesInput } from '$lib/schemas/preferences';
import { LOCALES } from '$lib/i18n/locales';
import { setLocaleCookie } from '$lib/i18n/cookie';
import * as preferences from '$lib/server/models/userPreferences';
import { requireUser } from '$lib/server/auth/requireUser';

export const savePreferences = command(preferencesInput, (input) =>
	preferences.upsertForUser(requireUser().id, input)
);

/**
 * The single writer of the user's language choice, and the cookie ⇄ DB
 * reconciliation point: it persists the locale to the durable DB record AND sets the
 * authoritative SSR cookie (so the very next request renders in the new language),
 * keeping the two sources in agreement. The validator (`z.enum(LOCALES)`) rejects an
 * unsupported locale before any work.
 */
export const setLanguage = command(z.enum(LOCALES), async (locale) => {
	const userId = requireUser().id;
	await preferences.setLanguageForUser(userId, locale);
	setLocaleCookie(getRequestEvent().cookies, locale);
});
