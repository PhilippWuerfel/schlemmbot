/// <reference types="bun" />
// DB-integration test: per-recipe chat persistence must be owner-scoped, idempotent
// per (user, recipe), ordered, and cascade away with the user or the recipe.

import { describe, test, expect, afterAll } from 'bun:test';
import type { RecipeDraft } from '../ai/schema';

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../prisma/db') : { db: null as never };
const recipe = hasDb ? await import('./recipe') : (null as never);
const convo = hasDb ? await import('./conversation') : (null as never);

const usedIds: string[] = [];

async function ensureUser(id: string) {
	const existing = await db.orm.public.User.where((u: any) => u.id.eq(id)).first();
	if (existing) return;
	const now = new Date();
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

const draft: RecipeDraft = {
	title: 'Lentil bowl',
	summary: 'A plant-forward bowl.',
	servings: 4,
	prepMinutes: 30,
	ingredients: [{ name: 'lentils', amount: 200, unit: 'g' }],
	steps: ['Rinse', 'Simmer']
};

async function userWithRecipe(id: string): Promise<string> {
	await ensureUser(id);
	const [created] = await recipe.createAiRecipesForUser(id, [draft]);
	return created.id;
}

describe.skipIf(!hasDb)('conversation model — per-recipe chat persistence', () => {
	afterAll(async () => {
		for (const id of usedIds) await db.orm.public.User.where((u: any) => u.id.eq(id)).delete();
	});

	test('getOrCreateConversation is idempotent per (user, recipe)', async () => {
		const u = 'test-convo-idem';
		const recipeId = await userWithRecipe(u);
		const first = await convo.getOrCreateConversation(u, recipeId);
		const second = await convo.getOrCreateConversation(u, recipeId);
		expect(first).toBe(second);
	});

	test('messages persist in order and are owner-scoped', async () => {
		const u = 'test-convo-order';
		const other = 'test-convo-order-other';
		const recipeId = await userWithRecipe(u);
		await ensureUser(other);

		const id = await convo.getOrCreateConversation(u, recipeId);
		await convo.appendMessage(id, 'user', 'Can I use brown rice?');
		await convo.appendMessage(id, 'assistant', 'Yes — it pairs well.');

		const messages = await convo.getMessagesForRecipe(u, recipeId);
		expect(messages.map((m) => `${m.role}:${m.content}`)).toEqual([
			'user:Can I use brown rice?',
			'assistant:Yes — it pairs well.'
		]);

		// Another user sees no transcript for the same recipe id.
		expect(await convo.getMessagesForRecipe(other, recipeId)).toHaveLength(0);
	});

	test('windowForPrompt keeps only the most recent turns', () => {
		const many = Array.from({ length: 30 }, (_, i) => ({
			id: `m${i}`,
			role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
			content: `msg ${i}`
		}));
		const windowed = convo.windowForPrompt(many);
		expect(windowed).toHaveLength(20);
		expect(windowed[0].content).toBe('msg 10');
		expect(windowed.at(-1)?.content).toBe('msg 29');
	});

	test('deleting the user cascades conversations and messages', async () => {
		const u = 'test-convo-cascade';
		const recipeId = await userWithRecipe(u);
		const id = await convo.getOrCreateConversation(u, recipeId);
		await convo.appendMessage(id, 'user', 'hello');

		await db.orm.public.User.where((x: any) => x.id.eq(u)).delete();

		expect(await db.orm.public.Conversation.where((c: any) => c.id.eq(id)).all()).toHaveLength(0);
		expect(await db.orm.public.Message.where((m: any) => m.conversationId.eq(id)).all()).toHaveLength(0);
	});

	test('deleting the recipe cascades its conversation', async () => {
		const u = 'test-convo-recipe-cascade';
		const recipeId = await userWithRecipe(u);
		const id = await convo.getOrCreateConversation(u, recipeId);
		await convo.appendMessage(id, 'assistant', 'hi');

		await db.orm.public.Recipe.where((r: any) => r.id.eq(recipeId)).delete();

		expect(await db.orm.public.Conversation.where((c: any) => c.id.eq(id)).all()).toHaveLength(0);
		expect(await db.orm.public.Message.where((m: any) => m.conversationId.eq(id)).all()).toHaveLength(0);
	});
});
