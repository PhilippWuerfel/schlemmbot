/// <reference types="bun" />
// Recipe management + chat-driven edit commands. Guarantees:
//   1. unauthenticated calls error(401) (always runs).
//   2. proposeEdit on a foreign recipe is a 404 (DB-gated).
//   3. proposeEdit returns a schema-valid offline proposal; createRecipe persists a
//      new owner-scoped recipe (DB-gated, via the mock AI proposal).
//
// $app/server is Vite-only (command unwraps to the raw handler; getRequestEvent reads
// shared-global locals). $env/dynamic/private is stubbed so provider.ts loads (no key
// => the offline mock proposal runs).

import { describe, test, expect, afterAll, mock } from 'bun:test';
import type { RecipeDraft } from '../server/ai/schema';
import { recipeEditInput } from '$lib/schemas/recipe';

const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });

mock.module('$app/server', () => ({
	query: (fn: any) => fn,
	command: (_schema: any, fn: any) => fn,
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));
mock.module('$env/dynamic/private', () => ({ env: {} }));

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../prisma/db') : { db: null as never };
const recipe = hasDb ? await import('../server/models/recipe') : (null as never);
const { proposeEdit, createRecipe } = await import('./recipe.remote.ts');

const draft: RecipeDraft = {
	title: 'Lentil bowl',
	summary: 'A plant-forward bowl.',
	servings: 4,
	prepMinutes: 30,
	ingredients: [{ name: 'lentils', amount: 200, unit: 'g' }],
	steps: ['Rinse', 'Simmer']
};

const usedIds: string[] = [];
async function userWithRecipe(id: string): Promise<string> {
	const now = new Date();
	const existing = await db.orm.User.where((u: any) => u.id.eq(id)).first();
	if (!existing) {
		await db.orm.User.create({
			id,
			name: id,
			email: `${id}@test.local`,
			emailVerified: false,
			createdAt: now,
			updatedAt: now
		});
		usedIds.push(id);
	}
	const [created] = await recipe.createAiRecipesForUser(id, [draft]);
	return created.id;
}

describe('recipe commands — auth enforcement', () => {
	test('proposeEdit throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (proposeEdit as any)({ id: 'x', changeSummary: 'make it vegan' });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});
});

describe.skipIf(!hasDb)('recipe commands — chat-driven edit', () => {
	afterAll(async () => {
		for (const id of usedIds) await db.orm.User.where((u: any) => u.id.eq(id)).delete();
	});

	test("proposeEdit on another user's recipe is a 404", async () => {
		const owner = 'test-propose-404-owner';
		const intruder = 'test-propose-404-intruder';
		const recipeId = await userWithRecipe(owner);
		const now = new Date();
		await db.orm.User.create({
			id: intruder,
			name: intruder,
			email: `${intruder}@test.local`,
			emailVerified: false,
			createdAt: now,
			updatedAt: now
		});
		usedIds.push(intruder);

		setLocals({ id: intruder });
		try {
			await (proposeEdit as any)({ id: recipeId, changeSummary: 'make it vegan' });
			throw new Error('expected 404');
		} catch (e: any) {
			expect(e.status).toBe(404);
		}
	});

	test('proposeEdit returns a schema-valid offline proposal', async () => {
		const u = 'test-propose-ok';
		const recipeId = await userWithRecipe(u);
		setLocals({ id: u });

		const result: any = await (proposeEdit as any)({
			id: recipeId,
			changeSummary: 'make it vegan'
		});
		expect(result.mock).toBe(true);
		expect(recipeEditInput.safeParse(result.recipe).success).toBe(true);
		expect(result.recipe.title).toContain('suggested');
	});

	test('createRecipe persists a new owner-scoped recipe', async () => {
		const u = 'test-create-copy';
		await userWithRecipe(u); // ensures the user exists
		setLocals({ id: u });

		const created: any = await (createRecipe as any)({
			title: 'Copied bowl',
			summary: null,
			servings: 2,
			prepMinutes: null,
			ingredients: [{ name: 'rice', amount: 100, unit: 'g', position: 0 }],
			steps: ['Cook']
		});

		expect(created.title).toBe('Copied bowl');
		const detail = await recipe.getRecipeForUser(u, created.id);
		expect(detail?.ingredients.map((i: any) => i.name)).toEqual(['rice']);
	});
});
