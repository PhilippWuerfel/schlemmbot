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

	test('updateRecipeForUser edits fields and replaces the ingredient set', async () => {
		const a = 'test-airecipe-update-a';
		await ensureUser(a);
		const [created] = await recipe.createAiRecipesForUser(a, drafts());

		const updated = await recipe.updateRecipeForUser(a, created.id, {
			title: 'Spiced chickpeas',
			summary: null,
			servings: 6,
			prepMinutes: 25,
			ingredients: [
				{ name: 'chickpeas', amount: 400, unit: 'g', position: 0 },
				{ name: 'cumin', amount: null, unit: null, position: 1 }
			],
			steps: ['Drain', 'Toast spices', 'Combine']
		});

		expect(updated?.title).toBe('Spiced chickpeas');
		expect(updated?.summary).toBeNull();
		expect(updated?.servings).toBe(6);
		expect(updated?.ingredients.map((i) => i.name)).toEqual(['chickpeas', 'cumin']);
		expect(updated?.steps).toEqual(['Drain', 'Toast spices', 'Combine']);

		// No orphaned ingredients from the original draft survive the replace.
		const ings = await db.orm.RecipeIngredient.where((i: any) => i.recipeId.eq(created.id)).all();
		expect(ings).toHaveLength(2);
	});

	test("updateRecipeForUser refuses another user's recipe", async () => {
		const a = 'test-airecipe-update-scope-a';
		const b = 'test-airecipe-update-scope-b';
		await ensureUser(a);
		await ensureUser(b);
		const [created] = await recipe.createAiRecipesForUser(a, drafts());

		const result = await recipe.updateRecipeForUser(b, created.id, {
			title: 'Hijacked',
			summary: null,
			servings: 1,
			prepMinutes: null,
			ingredients: [],
			steps: []
		});

		expect(result).toBeNull();
		// The real owner's recipe is untouched.
		const detail = await recipe.getRecipeForUser(a, created.id);
		expect(detail?.title).toBe('Lentil bowl');
	});

	test('deleteRecipeForUser removes an owned recipe; refuses a foreign one', async () => {
		const a = 'test-airecipe-delete-a';
		const b = 'test-airecipe-delete-b';
		await ensureUser(a);
		await ensureUser(b);
		const [created] = await recipe.createAiRecipesForUser(a, drafts());

		// A non-owner cannot delete it.
		expect(await recipe.deleteRecipeForUser(b, created.id)).toBe(false);
		expect(await recipe.getRecipeForUser(a, created.id)).not.toBeNull();

		// The owner can; ingredients cascade away.
		expect(await recipe.deleteRecipeForUser(a, created.id)).toBe(true);
		expect(await recipe.getRecipeForUser(a, created.id)).toBeNull();
		const ings = await db.orm.RecipeIngredient.where((i: any) => i.recipeId.eq(created.id)).all();
		expect(ings).toHaveLength(0);
	});

	test('createRecipeForUser creates an independent, owner-scoped recipe', async () => {
		const a = 'test-airecipe-copy-a';
		const b = 'test-airecipe-copy-b';
		await ensureUser(a);
		await ensureUser(b);

		const created = await recipe.createRecipeForUser(a, {
			title: 'Vegan lentil bowl',
			summary: null,
			servings: 4,
			prepMinutes: null,
			ingredients: [{ name: 'lentils', amount: 200, unit: 'g', position: 0 }],
			steps: ['Rinse', 'Simmer']
		});

		expect(created.title).toBe('Vegan lentil bowl');
		const detail = await recipe.getRecipeForUser(a, created.id);
		expect(detail?.summary).toBeNull();
		expect(detail?.ingredients.map((i) => i.name)).toEqual(['lentils']);
		expect(detail?.steps).toEqual(['Rinse', 'Simmer']);

		// A copy is plain and owner-scoped — invisible to other users.
		expect(await recipe.getRecipeForUser(b, created.id)).toBeNull();
	});
});
