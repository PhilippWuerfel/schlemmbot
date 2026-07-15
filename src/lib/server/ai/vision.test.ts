/// <reference types="bun" />
// Pure unit tests for the fridge-photo vision service (no network, no DB):
//   1. the agent-mode contract — with no API key `extractIngredients` returns canned
//      items flagged `mock: true`, and those items satisfy the schema the UI trusts.
//   2. we never trust raw model output — the detection schema accepts a valid payload
//      and rejects malformed ones (empty name, non-discrete count, bad confidence, cap).
//   3. the locale threads into the vision prompt.
//
// $env/dynamic/private is a Vite virtual module; stub it so provider.ts loads under
// bun. Empty env => hasApiKey false => extractIngredients runs the offline mock.

import { describe, test, expect, mock } from 'bun:test';

mock.module('$env/dynamic/private', () => ({ env: {} }));

const { extractIngredients } = await import('./vision');
const { mockDetectedIngredients } = await import('./mock');
const { buildVisionUser } = await import('./prompt');
const { detectedIngredientSchema, detectedIngredientsSchema } = await import('./schema');

describe('vision mock fallback — agent-mode contract', () => {
	test('mockDetectedIngredients returns localized, schema-valid flagged items', () => {
		for (const [locale, expectedFirstName] of [
			['de', 'Vollmilch'],
			['en', 'Whole milk']
		] as const) {
			const result = mockDetectedIngredients(locale);
			expect(result.mock).toBe(true);
			expect(result.items[0]?.name).toBe(expectedFirstName);
			expect(detectedIngredientsSchema.safeParse({ items: result.items }).success).toBe(true);
		}
	});

	test('with no API key, extractIngredients returns mock candidates in the requested locale', async () => {
		const image = new Uint8Array([0xff, 0xd8, 0xff]);
		expect((await extractIngredients(image, 'de')).items[0]?.name).toBe('Vollmilch');
		expect((await extractIngredients(image, 'en')).items[0]?.name).toBe('Whole milk');
	});
});

describe('detected-ingredient schema — untrusted output is validated', () => {
	test('accepts a valid item', () => {
		const ok = { name: 'Eier', count: 6, confidence: 'high' };
		expect(detectedIngredientSchema.safeParse(ok).success).toBe(true);
	});

	test('count may be null (loose food has no discrete count)', () => {
		const ok = { name: 'Karotten', count: null, confidence: 'medium' };
		expect(detectedIngredientSchema.safeParse(ok).success).toBe(true);
	});

	test('rejects an empty name, a non-positive/non-integer count, and a bad confidence', () => {
		expect(detectedIngredientSchema.safeParse({ name: '', count: 1, confidence: 'high' }).success).toBe(false);
		expect(detectedIngredientSchema.safeParse({ name: 'x', count: 0, confidence: 'high' }).success).toBe(false);
		expect(detectedIngredientSchema.safeParse({ name: 'x', count: 1.5, confidence: 'high' }).success).toBe(false);
		expect(detectedIngredientSchema.safeParse({ name: 'x', count: 1, confidence: 'sure' }).success).toBe(false);
	});

	test('caps the list at 40 items', () => {
		const item = { name: 'x', count: null, confidence: 'low' as const };
		expect(detectedIngredientsSchema.safeParse({ items: Array(40).fill(item) }).success).toBe(true);
		expect(detectedIngredientsSchema.safeParse({ items: Array(41).fill(item) }).success).toBe(false);
	});

	test('accepts an empty list (an unreadable photo yields zero items)', () => {
		expect(detectedIngredientsSchema.safeParse({ items: [] }).success).toBe(true);
	});
});

describe('vision prompt language follows the locale', () => {
	test('names items in English for locale "en"', () => {
		expect(buildVisionUser('en')).toContain('English');
	});

	test('names items in German for locale "de"', () => {
		expect(buildVisionUser('de')).toContain('German');
	});
});
