/// <reference types="bun" />
// Recipe management commands. Guarantees:
//   1. unauthenticated calls error(401) before any work (always runs).
//   2. update/delete on a foreign or missing recipe is a 404 (DB-gated).
//   3. update mutates an owned recipe; delete removes it (DB-gated).
//
// $app/server is Vite-only (command unwraps to the raw handler; getRequestEvent reads
// shared-global locals). $env/dynamic/private is stubbed so any transitive provider
// import loads under bun.

import { describe, test, expect, afterAll, mock } from 'bun:test';
import type { RecipeDraft } from '../server/ai/schema';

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
const { updateRecipe, setRecipeFavorite, deleteRecipe } = await import('./recipe.remote.ts');

const draft: RecipeDraft = {
	title: 'Lentil bowl',
	summary: 'A plant-forward bowl.',
	servings: 4,
	prepMinutes: 30,
	ingredients: [{ name: 'lentils', amount: 200, unit: 'g' }],
	steps: ['Rinse', 'Simmer']
};

const editDraft = {
	title: 'Updated bowl',
	summary: null,
	servings: 2,
	prepMinutes: null,
	ingredients: [{ name: 'rice', amount: 100, unit: 'g' }],
	steps: ['Cook']
};

const usedIds: string[] = [];
async function userWithRecipe(id: string): Promise<string> {
	const now = new Date().toISOString();
	const existing = await db.orm.public.User.where((u: any) => u.id.eq(id)).first();
	if (!existing) {
		await db.orm.public.User.create({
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
	test('updateRecipe throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (updateRecipe as any)({ id: 'x', draft: editDraft });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});

	test('deleteRecipe throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (deleteRecipe as any)('x');
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});

	test('setRecipeFavorite throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (setRecipeFavorite as any)({ id: 'x', isFavorite: true });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});
});

describe.skipIf(!hasDb)('recipe commands — owner scope + mutation', () => {
	afterAll(async () => {
		for (const id of usedIds) await db.orm.public.User.where((u: any) => u.id.eq(id)).delete();
	});

	test("updateRecipe on another user's recipe is a 404", async () => {
		const owner = 'test-update-404-owner';
		const intruder = 'test-update-404-intruder';
		const recipeId = await userWithRecipe(owner);
		const now = new Date().toISOString();
		await db.orm.public.User.create({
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
			await (updateRecipe as any)({ id: recipeId, draft: editDraft });
			throw new Error('expected 404');
		} catch (e: any) {
			expect(e.status).toBe(404);
		}
		// The owner's recipe is untouched.
		expect((await recipe.getRecipeForUser(owner, recipeId))?.title).toBe('Lentil bowl');
	});

	test('updateRecipe mutates an owned recipe', async () => {
		const u = 'test-update-ok';
		const recipeId = await userWithRecipe(u);
		setLocals({ id: u });

		await (updateRecipe as any)({ id: recipeId, draft: editDraft });

		const detail = await recipe.getRecipeForUser(u, recipeId);
		expect(detail?.title).toBe('Updated bowl');
		expect(detail?.servings).toBe(2);
		expect(detail?.ingredients.map((i: any) => i.name)).toEqual(['rice']);
	});

	test("deleteRecipe on another user's recipe is a 404 and leaves it intact", async () => {
		const owner = 'test-delete-404-owner';
		const recipeId = await userWithRecipe(owner);
		const intruder = 'test-delete-404-intruder';
		const now = new Date().toISOString();
		await db.orm.public.User.create({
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
			await (deleteRecipe as any)(recipeId);
			throw new Error('expected 404');
		} catch (e: any) {
			expect(e.status).toBe(404);
		}
		expect(await recipe.getRecipeForUser(owner, recipeId)).not.toBeNull();
	});

	test('deleteRecipe removes an owned recipe', async () => {
		const u = 'test-delete-ok';
		const recipeId = await userWithRecipe(u);
		setLocals({ id: u });

		await (deleteRecipe as any)(recipeId);
		expect(await recipe.getRecipeForUser(u, recipeId)).toBeNull();
	});

	test('setRecipeFavorite updates an owned recipe and rejects a foreign recipe', async () => {
		const owner = 'test-favorite-owner';
		const intruder = 'test-favorite-intruder';
		const recipeId = await userWithRecipe(owner);
		const now = new Date().toISOString();
		await db.orm.public.User.create({
			id: intruder,
			name: intruder,
			email: `${intruder}@test.local`,
			emailVerified: false,
			createdAt: now,
			updatedAt: now
		});
		usedIds.push(intruder);

		setLocals({ id: owner });
		await (setRecipeFavorite as any)({ id: recipeId, isFavorite: true });
		expect((await recipe.getRecipeForUser(owner, recipeId))?.isFavorite).toBe(true);

		setLocals({ id: intruder });
		try {
			await (setRecipeFavorite as any)({ id: recipeId, isFavorite: false });
			throw new Error('expected 404');
		} catch (e: any) {
			expect(e.status).toBe(404);
		}
		expect((await recipe.getRecipeForUser(owner, recipeId))?.isFavorite).toBe(true);
	});
});
