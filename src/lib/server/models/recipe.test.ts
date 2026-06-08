/// <reference types="bun" />
// DB-integration test: persisting AI-generated recipes must stay owner-scoped,
// store ingredients + steps, and cascade away when the user is deleted. Run:
// `bun run test:db`. Uses unique synthetic owner ids per test, cleaned up after.

import { describe, test, expect, afterAll } from 'bun:test';
import type { RecipeDraft } from '../ai/schema';

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../prisma/db') : { db: null as never };
const recipe = hasDb ? await import('./recipe') : (null as never);

const usedIds: string[] = [];

async function ensureUser(id: string) {
	const existing = await db.orm.User.where((u: any) => u.id.eq(id)).first();
	if (existing) return;
	const now = new Date();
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

function drafts(): RecipeDraft[] {
	return [
		{
			title: 'Lentil bowl',
			summary: 'A plant-forward bowl.',
			servings: 4,
			prepMinutes: 30,
			ingredients: [
				{ name: 'lentils', amount: 200, unit: 'g' },
				{ name: 'olive oil', amount: null, unit: null }
			],
			steps: ['Rinse lentils', 'Simmer until tender']
		},
		{
			title: 'Veg stew',
			summary: 'A simple stew.',
			servings: 4,
			prepMinutes: 40,
			ingredients: [{ name: 'onion', amount: 1, unit: null }],
			steps: ['Chop', 'Simmer']
		}
	];
}

describe.skipIf(!hasDb)('recipe model — AI recipe persistence', () => {
	afterAll(async () => {
		for (const id of usedIds) await db.orm.User.where((u: any) => u.id.eq(id)).delete();
	});

	test('createAiRecipesForUser persists owner-scoped recipes with ingredients + steps', async () => {
		const a = 'test-airecipe-persist-a';
		await ensureUser(a);

		const created = await recipe.createAiRecipesForUser(a, drafts());
		expect(created).toHaveLength(2);

		const list = await recipe.listRecipesForUser(a);
		expect(list.map((r) => r.title).sort()).toEqual(['Lentil bowl', 'Veg stew']);

		const detail = await recipe.getRecipeForUser(a, created.find((r) => r.title === 'Lentil bowl')!.id);
		expect(detail?.ingredients.map((i) => i.name)).toEqual(['lentils', 'olive oil']);
		expect(detail?.steps).toEqual(['Rinse lentils', 'Simmer until tender']);
	});

	test('generated recipes are invisible to other users', async () => {
		const a = 'test-airecipe-scope-a';
		const b = 'test-airecipe-scope-b';
		await ensureUser(a);
		await ensureUser(b);

		await recipe.createAiRecipesForUser(a, drafts());
		expect(await recipe.listRecipesForUser(b)).toHaveLength(0);
	});

	test('deleting the user cascades the generated recipes and their ingredients', async () => {
		const a = 'test-airecipe-cascade-a';
		await ensureUser(a);

		const created = await recipe.createAiRecipesForUser(a, drafts());
		const recipeIds = created.map((r) => r.id);

		await db.orm.User.where((u: any) => u.id.eq(a)).delete();

		const recipes = await db.orm.Recipe.where((r: any) => r.userId.eq(a)).all();
		expect(recipes).toHaveLength(0);
		for (const id of recipeIds) {
			const ings = await db.orm.RecipeIngredient.where((i: any) => i.recipeId.eq(id)).all();
			expect(ings).toHaveLength(0);
		}
	});
});
