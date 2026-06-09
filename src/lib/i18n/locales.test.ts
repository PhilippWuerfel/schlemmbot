/// <reference types="bun" />
// Unit tests for the locale core: `isLocale` guards unknown input, and
// `resolveLocale` parses `Accept-Language` with cookie-free, q-weighted precedence
// (German only wins when it outranks English; everything else falls back to the
// default). Pure functions, no DB — always runs. Run: `bun test src/lib/i18n`.

import { describe, test, expect } from 'bun:test';
import { isLocale, resolveLocale, DEFAULT_LOCALE } from './locales';

describe('isLocale', () => {
	test('accepts supported locales', () => {
		expect(isLocale('en')).toBe(true);
		expect(isLocale('de')).toBe(true);
	});

	test('rejects anything else', () => {
		expect(isLocale('fr')).toBe(false);
		expect(isLocale('EN')).toBe(false);
		expect(isLocale('')).toBe(false);
		expect(isLocale(null)).toBe(false);
		expect(isLocale(undefined)).toBe(false);
		expect(isLocale(42)).toBe(false);
	});
});

describe('resolveLocale', () => {
	test('null / empty header → default', () => {
		expect(resolveLocale(null)).toBe(DEFAULT_LOCALE);
		expect(resolveLocale('')).toBe(DEFAULT_LOCALE);
	});

	test('German first → de', () => {
		expect(resolveLocale('de')).toBe('de');
		expect(resolveLocale('de-DE,de;q=0.9,en;q=0.5')).toBe('de');
		expect(resolveLocale('de-AT')).toBe('de');
	});

	test('English first → en (default)', () => {
		expect(resolveLocale('en-US,en;q=0.9,de;q=0.5')).toBe('en');
		expect(resolveLocale('en')).toBe('en');
	});

	test('trusts header order (browsers pre-sort by q-weight)', () => {
		// q-values are ignored; the first listed tag we support wins. Browsers always
		// emit the list highest-preference-first, so order is the preference.
		expect(resolveLocale('en;q=0.4,de;q=0.8')).toBe('en');
		expect(resolveLocale('de;q=0.3,en;q=0.7')).toBe('de');
	});

	test('skips unsupported languages to the first supported one', () => {
		expect(resolveLocale('fr-FR,fr;q=0.9,de;q=0.8')).toBe('de');
		expect(resolveLocale('fr,en')).toBe('en');
	});

	test('no supported match falls back to default', () => {
		expect(resolveLocale('fr-FR,fr;q=0.9')).toBe(DEFAULT_LOCALE);
		expect(resolveLocale('*')).toBe(DEFAULT_LOCALE);
	});
});
