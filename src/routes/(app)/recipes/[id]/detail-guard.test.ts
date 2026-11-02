/// <reference types="bun" />
// The detail load 404s when the owner-scoped model returns null (foreign or missing
// id), so it can never leak another user's recipe. DB-gated and using the REAL model
// — a previous version stubbed `$lib/server/models/recipe` via mock.module, but that
// leaks across the whole `bun test` run and overrode the alias for other endpoints
// (e.g. the chat endpoint's owner-scope check). Real model + relative db import here.

import { describe, test, expect, afterAll } from 'bun:test';
import type { RecipeDraft } from '../../../../lib/server/ai/schema';

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../../prisma/db') : { db: null as never };
const recipe = hasDb ? await import('../../../../lib/server/models/recipe') : (null as never);
const { load } = await import('./+page.server.ts');

const draft: RecipeDraft = {
	title: 'Stew',
	summary: 'A simple stew.',
	servings: 2,
	prepMinutes: 20,
	ingredients: [{ name: 'onion', amount: 1, unit: null }],
	steps: ['Chop', 'Simmer']
};

const event = (userId: string, id: string) =>
	({ locals: { user: { id: userId } }, params: { id } }) as any;

describe.skipIf(!hasDb)('recipe detail guard', () => {
	const u = 'test-detail-guard';
	afterAll(async () => {
		await db.orm.public.User.where((x: any) => x.id.eq(u)).delete();
	});

	async function ensureUser() {
		const existing = await db.orm.public.User.where((x: any) => x.id.eq(u)).first();
		if (existing) return;
		const now = new Date().toISOString();
		await db.orm.public.User.create({
			id: u,
			name: u,
			email: `${u}@test.local`,
			emailVerified: false,
			createdAt: now,
			updatedAt: now
		});
	}

	test('throws 404 when the recipe is missing / not owned', async () => {
		await ensureUser();
		try {
			await load(event(u, 'no-such-recipe-id'));
			throw new Error('expected a 404 to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(404);
		}
	});

	test('returns the recipe and its (empty) transcript for the owner', async () => {
		await ensureUser();
		const [created] = await recipe.createAiRecipesForUser(u, [draft]);
		const result: any = await load(event(u, created.id));
		expect(result.recipe.id).toBe(created.id);
		expect(result.messages).toEqual([]);
	});
});
