/// <reference types="bun" />
// The detail load 404s when the owner-scoped model returns null (foreign or
// missing id), so it can never leak another user's recipe.

import { describe, test, expect, mock } from 'bun:test';

let recipeResult: unknown = null;
mock.module('$lib/server/models/recipe', () => ({
	getRecipeForUser: async () => recipeResult
}));

const { load } = await import('./+page.server.ts');

const event = (id: string) =>
	({ locals: { user: { id: 'user-1' } }, params: { id } }) as any;

describe('recipe detail guard', () => {
	test('throws 404 when the recipe is not found / not owned', async () => {
		recipeResult = null;
		try {
			await load(event('someone-elses-recipe'));
			throw new Error('expected a 404 to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(404);
		}
	});

	test('returns the recipe when found for this user', async () => {
		recipeResult = { id: 'recipe-1', title: 'Stew', ingredients: [], steps: [] };
		const result: any = await load(event('recipe-1'));
		expect(result.recipe.id).toBe('recipe-1');
	});
});
