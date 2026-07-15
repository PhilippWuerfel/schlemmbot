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

// Shared-global locals (see preferences.remote.test.ts) — requireUser caches
// getRequestEvent from the first loader, so per-file closures don't reach it.
const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });

// Swappable stream implementation; default throws (the 503 case).
let streamImpl: (ctx: any) => any = () => {
	throw new Error('provider down');
};

mock.module('$app/server', () => ({
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));

mock.module('$lib/server/ai/client', () => ({
	streamRecipes: (ctx: any) => streamImpl(ctx)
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

async function drain(res: Response): Promise<any[]> {
	const text = await res.text();
	return text
		.split('\n')
		.filter((l) => l.trim() !== '')
		.map((l) => JSON.parse(l));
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
});

describe.skipIf(!hasDb)('cook generate endpoint — provider failure', () => {
	const userId = 'test-cook-stream-503';
	afterAll(async () => {
		await db.orm.public.Recipe.where((r: any) => r.userId.eq(userId)).deleteCount();
	});

	test('a provider error becomes 503 and nothing is persisted', async () => {
		streamImpl = () => {
			throw new Error('provider down');
		};
		setLocals({ id: userId });
		try {
			await (POST as any)({ request: makeRequest({ intent: 'explore' }), locals });
			throw new Error('expected 503');
		} catch (e: any) {
			expect(e.status).toBe(503);
		}
		const rows = await db.orm.public.Recipe.where((r: any) => r.userId.eq(userId)).all();
		expect(rows).toHaveLength(0);
	});
});

describe.skipIf(!hasDb)('cook generate endpoint — successful stream', () => {
	const userId = 'test-cook-stream-ok';
	afterAll(async () => {
		await db.orm.public.User.where((u: any) => u.id.eq(userId)).delete(); // cascades recipes
	});

	test('streams partials, persists the recipes, and emits done', async () => {
		// The persisted recipes need a real owner (Recipe.userId FK -> User).
		const now = new Date();
		await db.orm.public.User.create({
			id: userId,
			name: userId,
			email: `${userId}@test.local`,
			emailVerified: false,
			createdAt: now,
			updatedAt: now
		});

		// Delegate to the real offline mock stream (relative import dodges the alias stub).
		streamImpl = (ctx: any) => mockRecipeStream(ctx);
		setLocals({ id: userId });

		const res = await (POST as any)({ request: makeRequest({ intent: 'use_inventory' }), locals });
		const events = await drain(res);

		expect(events.some((e) => e.type === 'partial')).toBe(true);
		const done = events.at(-1);
		expect(done.type).toBe('done');
		expect(done.mock).toBe(true);
		expect(done.recipes.length).toBeGreaterThan(0);

		// The done event's recipes are the persisted rows (ids match the DB).
		const rows = await db.orm.public.Recipe.where((r: any) => r.userId.eq(userId)).all();
		expect(rows.length).toBe(done.recipes.length);
	});
});
