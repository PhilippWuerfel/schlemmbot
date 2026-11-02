/// <reference types="bun" />

import { afterAll, describe, expect, test } from 'bun:test';
import type { RecipeDraft } from '../ai/schema';

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../prisma/db') : { db: null as never };
const recipe = hasDb ? await import('./recipe') : (null as never);
const share = hasDb ? await import('./recipeShare') : (null as never);
const usedIds: string[] = [];

const draft: RecipeDraft = {
	title: 'Shared lentil bowl', summary: 'A plant-forward bowl.', servings: 4, prepMinutes: 30,
	ingredients: [{ name: 'lentils', amount: 200, unit: 'g' }], steps: ['Rinse', 'Simmer']
};

async function ensureUser(id: string) {
	if (await db.orm.public.User.where((user: any) => user.id.eq(id)).first()) return;
	const now = new Date().toISOString();
	await db.orm.public.User.create({ id, name: id, email: `${id}@test.local`, emailVerified: false, createdAt: now, updatedAt: now });
	usedIds.push(id);
}

describe.skipIf(!hasDb)('recipe share model', () => {
	afterAll(async () => { for (const id of usedIds) await db.orm.public.User.where((user: any) => user.id.eq(id)).delete(); });

	test('creates one active share, exposes minimized content, and revokes it', async () => {
		const owner = 'test-share-owner';
		await ensureUser(owner);
		const [created] = await recipe.createAiRecipesForUser(owner, [draft]);
		const token = await share.getOrCreateForUser(owner, created.id);
		expect(token).toMatch(/^[0-9a-f-]{36}$/);
		expect(await share.getOrCreateForUser(owner, created.id)).toBe(token);
		expect(await share.getSharedRecipe(token!)).toEqual({ id: created.id, title: draft.title, summary: draft.summary, servings: draft.servings, prepMinutes: draft.prepMinutes, category: null, steps: draft.steps, ingredients: [{ name: 'lentils', amount: 200, unit: 'g', position: 0 }] });
		expect(await share.revokeForUser(owner, created.id)).toBe(true);
		expect(await share.getSharedRecipe(token!)).toBeNull();
	});

	test('keeps management owner-scoped and imports an independent copy without chat', async () => {
		const owner = 'test-share-import-owner';
		const visitor = 'test-share-import-visitor';
		await ensureUser(owner); await ensureUser(visitor);
		const [source] = await recipe.createAiRecipesForUser(owner, [draft]);
		await recipe.setRecipeFavoriteForUser(owner, source.id, true);
		const token = await share.getOrCreateForUser(owner, source.id);
		expect(await share.getOrCreateForUser(visitor, source.id)).toBeNull();
		expect(await share.revokeForUser(visitor, source.id)).toBe(false);
		const importedId = await share.importSharedRecipeForUser(visitor, token!);
		const imported = await recipe.getRecipeForUser(visitor, importedId!);
		expect(imported?.id).not.toBe(source.id);
		expect(imported?.isFavorite).toBe(false);
		expect(imported?.ingredients.map((ingredient) => ingredient.name)).toEqual(['lentils']);
		expect(await db.orm.public.Conversation.where((conversation: any) => conversation.recipeId.eq(importedId!)).all()).toEqual([]);
		await recipe.deleteRecipeForUser(owner, source.id);
		expect(await share.getSharedRecipe(token!)).toBeNull();
		expect(await recipe.getRecipeForUser(visitor, importedId!)).not.toBeNull();
	});

	test('rejects malformed shared steps and imports no partial copy', async () => {
		const owner = 'test-share-malformed-owner';
		const visitor = 'test-share-malformed-visitor';
		await ensureUser(owner); await ensureUser(visitor);
		const [source] = await recipe.createAiRecipesForUser(owner, [draft]);
		const token = await share.getOrCreateForUser(owner, source.id);
		await db.orm.public.Recipe.where({ id: source.id, userId: owner }).update({
			steps: { unexpected: 'shape' }
		});

		await expect(share.getSharedRecipe(token!)).rejects.toThrow();
		await expect(share.importSharedRecipeForUser(visitor, token!)).rejects.toThrow();
		expect(await db.orm.public.Recipe.where({ userId: visitor }).all()).toHaveLength(0);
	});
});
