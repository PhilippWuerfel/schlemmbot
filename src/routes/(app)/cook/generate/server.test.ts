/// <reference types="bun" />
// The cook generate endpoint. Two guarantees (the same the old command had):
//   1. unauthenticated POSTs error(401) before any work (always runs).
//   2. a provider failure maps to error(503) and nothing is persisted (DB-gated).
//
// `$app/server` is Vite-only, so we stub it (requireUser reads getRequestEvent's
// locals). We stub ONLY the AI client to force a failure — not the models, since
// mock.module leaks across files in one `bun test` run and would break DB tests.

import { describe, test, expect, afterAll, mock } from 'bun:test';

// Shared-global locals (see preferences.remote.test.ts) — requireUser caches
// getRequestEvent from the first loader, so per-file closures don't reach it.
const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });

mock.module('$app/server', () => ({
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));

mock.module('$lib/server/ai/client', () => ({
	// Throws synchronously at stream-setup → the endpoint maps it to 503 before
	// returning a Response, so nothing is ever persisted.
	streamRecipes: () => {
		throw new Error('provider down');
	}
}));

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../../prisma/db') : { db: null as never };
const { POST } = await import('./+server.ts');

const makeRequest = (body: unknown) => ({ json: async () => body }) as unknown as Request;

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
		await db.orm.Recipe.where((r: any) => r.userId.eq(userId)).deleteCount();
	});

	test('a provider error becomes 503 and nothing is persisted', async () => {
		setLocals({ id: userId });
		try {
			await (POST as any)({ request: makeRequest({ intent: 'explore' }) });
			throw new Error('expected 503');
		} catch (e: any) {
			expect(e.status).toBe(503);
		}
		const rows = await db.orm.Recipe.where((r: any) => r.userId.eq(userId)).all();
		expect(rows).toHaveLength(0);
	});
});
