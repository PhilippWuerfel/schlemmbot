/// <reference types="bun" />
// Pure unit tests (no network, no DB):
//   1. the agent-mode contract — with no API key the service returns mock drafts,
//      and those drafts satisfy the same schema the UI trusts.
//   2. we never trust raw model output — a malformed draft fails the schema.

import { describe, test, expect } from 'bun:test';
import { mockRecipes } from './mock';
import { recipeDraftSchema, recipeDraftsSchema } from './schema';
import type { GenerateContext } from './types';

const ctx: GenerateContext = {
	input: { intent: 'use_inventory' },
	prefs: { dietary: 'vegan', allergies: ['peanut'], householdSize: 4, timeBudget: 'quick' },
	inventory: [{ id: '1', name: 'lentils', quantity: 200, unit: 'g' }]
};

describe('AI mock fallback — agent-mode contract', () => {
	test('mockRecipes returns drafts that satisfy the recipe schema', () => {
		const recipes = mockRecipes(ctx);
		expect(recipes.length).toBeGreaterThan(0);
		for (const r of recipes) expect(recipeDraftSchema.safeParse(r).success).toBe(true);
		expect(recipeDraftsSchema.safeParse({ recipes }).success).toBe(true);
	});

	test('mock scales servings to the household size', () => {
		expect(mockRecipes(ctx).every((r) => r.servings === 4)).toBe(true);
	});

	test('mock works with an empty inventory (pantry-staple fallback)', () => {
		const recipes = mockRecipes({ ...ctx, inventory: [] });
		expect(recipeDraftsSchema.safeParse({ recipes }).success).toBe(true);
	});
});

describe('recipe draft schema — untrusted output is validated', () => {
	test('rejects a malformed draft (missing title, empty ingredients)', () => {
		const bad = {
			recipes: [{ summary: 'x', servings: 2, prepMinutes: 10, ingredients: [], steps: [] }]
		};
		expect(recipeDraftsSchema.safeParse(bad).success).toBe(false);
	});

	test('rejects a draft with a zero/negative serving count', () => {
		const draft = {
			title: 't',
			summary: 's',
			servings: 0,
			prepMinutes: 10,
			ingredients: [{ name: 'rice', amount: null, unit: null }],
			steps: ['cook']
		};
		expect(recipeDraftSchema.safeParse(draft).success).toBe(false);
	});
});
