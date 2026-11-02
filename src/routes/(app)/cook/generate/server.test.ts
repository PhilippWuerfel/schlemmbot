/// <reference types="bun" />
// The cook generate endpoint, end to end through the server:
//   1. unauthenticated POSTs error(401) before any work (always runs).
//   2. a provider failure maps to error(503) and nothing is persisted (DB-gated).
//   3. a successful stream persists the recipes and emits a `done` event (DB-gated).
//
// `$app/server` is Vite-only, so we stub it (requireUser reads getRequestEvent's
// locals). The AI client is stubbed via a swappable `streamImpl` — for (2) it throws,
// for (3) it delegates to the REAL offline mock stream (imported relatively, so the
// alias stub doesn't capture it). We do NOT stub the models — that would leak.

import { describe, test, expect, afterAll, mock } from 'bun:test';
import { mockRecipeStream } from '../../../../lib/server/ai/mock';
import { readNdjson } from '../../../../lib/ndjson';
import { generationStreamEvent } from '../../../../lib/stream-events';

// Shared-global locals (see preferences.remote.test.ts) — requireUser caches
// getRequestEvent from the first loader, so per-file closures don't reach it.
const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });

// Swappable stream implementation; default throws (the 503 case).
let streamImpl: (ctx: any) => any = () => {
	throw new Error('provider down');
};
let capturedContext: any = null;
const capturedErrors: unknown[] = [];

mock.module('$app/server', () => ({
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));

mock.module('$lib/server/ai/client', () => ({
	streamRecipes: (ctx: any) => streamImpl(ctx)
}));
mock.module('$lib/server/monitoring', () => ({
	reportUnexpectedError: (error: unknown) => capturedErrors.push(error)
}));

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../../prisma/db') : { db: null as never };
const { POST } = await import('./+server.ts');

const makeRequest = (body: unknown) =>
	new Request('http://localhost/test', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});

// The endpoint reads locals.locale (the AI-output locale fallback) after auth.
const locals = { locale: 'en' as const };
const cookingPreferences = {
	dietary: null,
	excludedIngredients: [],
	householdSize: null,
	timeBudget: null
};

async function drain(res: Response) {
	return Array.fromAsync(readNdjson(res.body!, generationStreamEvent));
}

describe('cook generate endpoint — auth enforcement', () => {
	test('POST throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (POST as any)({ request: makeRequest({ intent: 'use_inventory' }) });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});

	test('POST throws 400 for invalid temporary preferences', async () => {
		setLocals({ id: 'test-invalid-cook-input' });
		try {
			await (POST as any)({
				request: makeRequest({
					intent: 'use_inventory',
					preferences: { ...cookingPreferences, householdSize: 13 }
				}),
				locals
			});
			throw new Error('expected 400');
		} catch (e: any) {
			expect(e.status).toBe(400);
		}
	});
});

describe.skipIf(!hasDb)('cook generate endpoint — provider failure', () => {
	const userId = 'test-cook-stream-503';
	afterAll(async () => {
		await db.orm.public.Recipe.where((r: any) => r.userId.eq(userId)).deleteAndCount();
	});

	test('a provider error becomes 503 and nothing is persisted', async () => {
		capturedErrors.length = 0;
		const providerError = new Error('provider down');
		streamImpl = () => {
			throw providerError;
		};
		setLocals({ id: userId });
		try {
			await (POST as any)({
				request: makeRequest({ intent: 'explore', preferences: cookingPreferences }),
				locals
			});
			throw new Error('expected 503');
		} catch (e: any) {
			expect(e.status).toBe(503);
		}
		const rows = await db.orm.public.Recipe.where((r: any) => r.userId.eq(userId)).all();
		expect(rows).toHaveLength(0);
		expect(capturedErrors).toEqual([providerError]);
	});

	test('an asynchronous stream failure emits error, captures once, and persists nothing', async () => {
		capturedErrors.length = 0;
		const streamError = new Error('stream failed');
		streamImpl = () => ({
			partialObjectStream: (async function* () {
				throw streamError;
			})(),
			recipes: Promise.resolve([]),
			completion: Promise.resolve(),
			mock: false
		});
		setLocals({ id: userId });

		const res = await (POST as any)({
			request: makeRequest({ intent: 'explore', preferences: cookingPreferences }),
			locals
		});
		expect(await drain(res)).toEqual([
			{ type: 'error', message: 'Recipe generation failed. Please try again.' }
		]);
		expect(capturedErrors).toEqual([streamError]);
		expect(await db.orm.public.Recipe.where((r: any) => r.userId.eq(userId)).all()).toHaveLength(0);
	});

});

describe.skipIf(!hasDb)('cook generate endpoint — successful stream', () => {
	const userId = 'test-cook-stream-ok';
	afterAll(async () => {
		await db.orm.public.User.where((u: any) => u.id.eq(userId)).delete(); // cascades recipes
	});

	test('streams partials, persists the recipes, and emits done', async () => {
		// The persisted recipes need a real owner (Recipe.userId FK -> User).
		await db.orm.public.User.where((u: any) => u.id.eq(userId)).deleteAndCount();
		const now = new Date().toISOString();
		await db.orm.public.User.create({
			id: userId,
			name: userId,
			email: `${userId}@test.local`,
			emailVerified: false,
			createdAt: now,
			updatedAt: now
		});
		await db.orm.public.UserPreferences.create({
			id: crypto.randomUUID(),
			userId,
			dietary: 'vegan',
			excludedIngredients: ['profile-only ingredient'],
			householdSize: 2,
			timeBudget: 'quick',
			language: 'de'
		});

		// Delegate to the real offline mock stream (relative import dodges the alias stub).
		streamImpl = (ctx: any) => {
			capturedContext = ctx;
			return mockRecipeStream(ctx);
		};
		setLocals({ id: userId });

		const temporaryPreferences = {
			dietary: 'vegetarian',
			excludedIngredients: ['temporary ingredient'],
			householdSize: 4,
			timeBudget: 'normal'
		};
		const res = await (POST as any)({
			request: makeRequest({
				intent: 'use_inventory',
				preferences: temporaryPreferences
			}),
			locals
		});
		const events = await drain(res);

		expect(events.some((e) => e.type === 'partial')).toBe(true);
		const done = events.at(-1);
		if (done?.type !== 'done') throw new Error('Expected terminal done event');
		expect(done.mock).toBe(true);
		expect(done.recipes.length).toBeGreaterThan(0);
		expect(done.recipes.every((recipe) => !recipe.isFavorite)).toBe(true);
		expect(done.recipes.every((recipe) => recipe.servings === 4)).toBe(true);
		expect(capturedContext.input.preferences).toEqual(temporaryPreferences);
		expect(capturedContext.locale).toBe('de');

		// The done event's recipes are the persisted rows (ids match the DB).
		const rows = await db.orm.public.Recipe.where((r: any) => r.userId.eq(userId)).all();
		expect(rows.length).toBe(done.recipes.length);
		expect(rows.every((recipe: any) => !recipe.isFavorite)).toBe(true);

		const stored = await db.orm.public.UserPreferences.where((p: any) => p.userId.eq(userId)).first();
		expect(stored?.householdSize).toBe(2);
		expect(stored?.excludedIngredients).toEqual(['profile-only ingredient']);
	});
});
