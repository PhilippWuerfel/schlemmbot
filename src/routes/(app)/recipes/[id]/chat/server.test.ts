/// <reference types="bun" />
// The per-recipe chat endpoint. Guarantees:
//   1. unauthenticated POSTs error(401) before any work (always runs).
//   2. a foreign / missing recipe is a 404 (DB-gated).
//   3. a turn streams and persists both the user message and the assistant reply,
//      using the offline mock stream (no API key) (DB-gated).
//
// We stub only `$app/server` (requireUser's getRequestEvent). The AI client is NOT
// stubbed — with no key it runs the real mock chat stream, which is what we assert.

import { describe, test, expect, afterAll, mock } from 'bun:test';
import type { RecipeDraft } from '../../../../../lib/server/ai/schema';

// Shared-global locals (see preferences.remote.test.ts) — requireUser caches
// getRequestEvent from the first loader, so per-file closures don't reach it.
const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });

mock.module('$app/server', () => ({
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));

// $env/dynamic/private is a Vite virtual module; stub it so provider.ts loads under
// bun. Empty env => hasApiKey false => the real offline mock chat stream runs.
mock.module('$env/dynamic/private', () => ({ env: {} }));

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../../../prisma/db') : { db: null as never };
const recipe = hasDb ? await import('../../../../../lib/server/models/recipe') : (null as never);
const convo = hasDb
	? await import('../../../../../lib/server/models/conversation')
	: (null as never);
const { POST } = await import('./+server.ts');

const makeRequest = (body: unknown) =>
	new Request('http://localhost/test', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});

// The endpoint reads locals.locale (the AI-output locale fallback). requireUser still
// resolves the user via the global getRequestEvent stub; this is just the per-request
// locale the handler destructures from its event.
const locals = { locale: 'en' as const };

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

async function drain(res: Response): Promise<any[]> {
	const text = await res.text();
	return text
		.split('\n')
		.filter((l) => l.trim() !== '')
		.map((l) => JSON.parse(l));
}

describe('chat endpoint — auth enforcement', () => {
	test('POST throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (POST as any)({ request: makeRequest({ message: 'hi' }), params: { id: 'x' } });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});
});

describe.skipIf(!hasDb)('chat endpoint — owner scope + persistence', () => {
	afterAll(async () => {
		for (const id of usedIds) await db.orm.User.where((u: any) => u.id.eq(id)).delete();
	});

	test('a recipe the user does not own is a 404', async () => {
		const owner = 'test-chat-404-owner';
		const intruder = 'test-chat-404-intruder';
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
			await (POST as any)({ request: makeRequest({ message: 'hi' }), params: { id: recipeId } });
			throw new Error('expected 404');
		} catch (e: any) {
			expect(e.status).toBe(404);
		}
	});

	test('a Q&A turn streams text and persists both messages (mock stream)', async () => {
		const u = 'test-chat-qa';
		const recipeId = await userWithRecipe(u);
		setLocals({ id: u });

		const res = await (POST as any)({
			request: makeRequest({ message: 'How long does it keep?' }),
			params: { id: recipeId },
			locals
		});
		const events = await drain(res);

		expect(events.some((e) => e.type === 'text')).toBe(true);
		const done = events.at(-1);
		expect(done.type).toBe('done');
		expect(done.mock).toBe(true);
		expect(done.proposal).toBeNull();

		const messages = await convo.getMessagesForRecipe(u, recipeId);
		expect(messages.map((m) => m.role)).toEqual(['user', 'assistant']);
		expect(messages[0].content).toBe('How long does it keep?');
		expect(messages[1].content.length).toBeGreaterThan(0);
	});

	test('an edit-intent turn emits a proposal and persists it', async () => {
		const u = 'test-chat-propose';
		const recipeId = await userWithRecipe(u);
		setLocals({ id: u });

		const res = await (POST as any)({
			request: makeRequest({ message: 'make it vegan please' }),
			params: { id: recipeId },
			locals
		});
		const events = await drain(res);

		const proposeEvent = events.find((e) => e.type === 'propose');
		expect(proposeEvent?.changeSummary).toContain('vegan');
		expect(events.at(-1).proposal).toContain('vegan');

		const messages = await convo.getMessagesForRecipe(u, recipeId);
		expect(messages[0].content).toBe('make it vegan please');
		expect(messages.some((m) => m.role === 'assistant')).toBe(true);
	});
});
