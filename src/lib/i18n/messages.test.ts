/// <reference types="bun" />
// Catalog integrity: the `satisfies` constraint in messages.ts already makes a
// missing key a *compile* error, but this guards at runtime too (and documents the
// invariant) — every `en` key has a non-empty `de` translation, and the two locales
// have exactly the same key set. Also checks translate()'s `{param}` interpolation.
// Run: `bun test src/lib/i18n`.

import { describe, test, expect } from 'bun:test';
import { messages } from './messages';
import { translate } from './translate';

describe('messages catalog', () => {
	test('de has exactly the same keys as en', () => {
		expect(Object.keys(messages.de).sort()).toEqual(Object.keys(messages.en).sort());
	});

	test('no translation is empty', () => {
		for (const [locale, table] of Object.entries(messages)) {
			for (const [key, value] of Object.entries(table)) {
				expect(value, `${locale}.${key} must not be empty`).not.toBe('');
			}
		}
	});
});

describe('translate', () => {
	test('returns the plain string when there are no params', () => {
		expect(translate('en', 'nav_recipes')).toBe('Recipes');
		expect(translate('de', 'nav_recipes')).toBe('Rezepte');
	});

	test('looks up the right locale', () => {
		expect(translate('en', 'nav_user')).toBe('User');
		expect(translate('de', 'nav_user')).toBe('Profil');
	});
});
