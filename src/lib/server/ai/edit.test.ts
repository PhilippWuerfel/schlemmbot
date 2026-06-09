/// <reference types="bun" />
// The offline edit proposal must be schema-valid and reflect the requested change.
// edit.ts imports provider.ts ($env/dynamic/private, Vite-only) — stub it for bun.

import { describe, test, expect, mock } from 'bun:test';

mock.module('$env/dynamic/private', () => ({ env: {} }));

const { mockEdit, buildEditSystem } = await import('./edit');
const { recipeEditInput } = await import('$lib/schemas/recipe');

const recipe = {
	id: 'r1',
	title: 'Lentil bowl',
	summary: 'Hearty',
	servings: 4,
	prepMinutes: 30,
	category: null,
	ingredients: [{ id: 'i1', name: 'lentils', amount: 200, unit: 'g', position: 0 }],
	steps: ['Rinse', 'Simmer']
};

describe('AI edit proposal — offline mock', () => {
	test('mockEdit returns a schema-valid proposal that notes the change', () => {
		const proposal = mockEdit(recipe as any, 'make it vegan');
		expect(recipeEditInput.safeParse(proposal).success).toBe(true);
		expect(proposal.steps.at(-1)).toContain('make it vegan');
		expect(proposal.ingredients.map((i) => i.name)).toEqual(['lentils']);
	});

	test('a recipe with no summary / prep stays schema-valid (nullable fields)', () => {
		const sparse = { ...recipe, summary: null, prepMinutes: null };
		const proposal = mockEdit(sparse as any, 'halve it');
		expect(recipeEditInput.safeParse(proposal).success).toBe(true);
		expect(proposal.summary).toBeNull();
		expect(proposal.prepMinutes).toBeNull();
	});
});

describe('AI edit system prompt — language follows the locale', () => {
	test('instructs German for locale "de", English for "en"', () => {
		expect(buildEditSystem(null, 'de')).toContain('German');
		expect(buildEditSystem(null, 'en')).toContain('English');
	});
});
