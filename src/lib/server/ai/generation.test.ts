/// <reference types="bun" />
// Pure unit tests (no network, no DB):
//   1. the agent-mode contract — with no API key the service returns mock drafts,
//      and those drafts satisfy the same schema the UI trusts.
//   2. we never trust raw model output — a malformed draft fails the schema.

import { describe, test, expect } from 'bun:test';
import { mockRecipes, mockRecipeStream } from './mock';
import { buildUser } from './prompt';
import { recipeDraftSchema, recipeDraftsSchema } from './schema';
import type { GenerateContext } from './types';

const ctx: GenerateContext = {
	input: {
		intent: 'use_inventory',
		preferences: {
			dietary: 'vegan',
			excludedIngredients: ['peanut'],
			householdSize: 4,
			timeBudget: 'quick'
		}
	},
	inventory: [{ id: '1', name: 'lentils', quantity: 200, unit: 'g' }],
	locale: 'en'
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

	test('mock respects excluded ingredients and a quick time budget', () => {
		const recipes = mockRecipes({
			...ctx,
			input: {
				...ctx.input,
				preferences: {
					...ctx.input.preferences,
					excludedIngredients: ['lentils'],
					timeBudget: 'quick'
				}
			},
			inventory: [{ id: 'excluded', name: 'Lentils', quantity: null, unit: null }]
		});

		expect(recipes.every((recipe) => recipe.prepMinutes <= 30)).toBe(true);
		expect(
			recipes.flatMap((recipe) => recipe.ingredients).every((ingredient) => ingredient.name.toLocaleLowerCase() !== 'lentils')
		).toBe(true);
	});

	test('mock does not use unclassified inventory for a restricted diet', () => {
		const recipes = mockRecipes({
			...ctx,
			input: {
				...ctx.input,
				preferences: { ...ctx.input.preferences, dietary: 'pescetarian' }
			},
			inventory: [{ id: 'meat', name: 'chicken', quantity: null, unit: null }]
		});

		expect(
			recipes
				.flatMap((recipe) => recipe.ingredients)
				.every((ingredient) => ingredient.name.toLocaleLowerCase() !== 'chicken')
		).toBe(true);
	});

	test('mock works with an empty inventory (pantry-staple fallback)', () => {
		const recipes = mockRecipes({ ...ctx, inventory: [] });
		expect(recipeDraftsSchema.safeParse({ recipes }).success).toBe(true);
	});
});

describe('AI mock stream — progressive reveal contract', () => {
	test('snapshots fill in over time and end in full, schema-valid drafts', async () => {
		const stream = mockRecipeStream(ctx);

		const snapshots: Array<Array<{ title?: string; steps?: string[] }>> = [];
		for await (const partial of stream.partialObjectStream) {
			snapshots.push((partial.recipes ?? []) as Array<{ title?: string; steps?: string[] }>);
		}

		// At least two snapshots, every one with the full count of (partial) recipes.
		expect(snapshots.length).toBeGreaterThanOrEqual(2);
		for (const snap of snapshots) expect(snap.length).toBeGreaterThan(0);

		// Richness grows: the first snapshot has titles but no steps; the last has steps.
		expect(snapshots[0][0].title).toBeTruthy();
		expect(snapshots[0][0].steps).toBeUndefined();
		expect((snapshots.at(-1) as { steps?: string[] }[])[0].steps?.length).toBeGreaterThan(0);

		// The resolved, final recipes are flagged mock and satisfy the trusted schema.
		const recipes = await stream.recipes;
		expect(stream.mock).toBe(true);
		expect(recipeDraftsSchema.safeParse({ recipes }).success).toBe(true);
	});
});

describe('prompt language follows the locale', () => {
	test('includes excluded ingredients as a hard constraint', () => {
		expect(buildUser(ctx)).toContain(
			'Excluded ingredients (HARD constraint — never include): peanut.'
		);
	});

	test('makes pescetarian restrictions explicit', () => {
		const user = buildUser({
			...ctx,
			input: {
				...ctx.input,
				preferences: { ...ctx.input.preferences, dietary: 'pescetarian' }
			}
		});
		expect(user).toContain('fish and shellfish are allowed. Never include meat or poultry.');
	});

	test('the rules instruct English for locale "en"', () => {
		expect(buildUser({ ...ctx, locale: 'en' })).toContain('Respond in English.');
	});

	test('the rules instruct German for locale "de"', () => {
		const user = buildUser({ ...ctx, locale: 'de' });
		expect(user).toContain('Respond in German.');
		expect(user).not.toContain('Respond in English.');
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
