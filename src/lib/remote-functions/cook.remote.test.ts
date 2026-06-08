/// <reference types="bun" />
// The cook remote command. Two guarantees:
//   1. unauthenticated calls error(401) before any work (always runs).
//   2. a provider failure maps to error(503) and nothing is persisted (DB-gated).
//
// `$app/server` is Vite-only, so we stub it (command unwraps to the raw handler,
// getRequestEvent feeds controlled locals). We also stub ONLY the AI client to
// force a failure — we do NOT mock the models, since mock.module leaks across
// files in one `bun test` run and would break the DB model tests.

import { describe, test, expect, afterAll, mock } from 'bun:test';

let locals: { user: unknown } = { user: null };

mock.module('$app/server', () => ({
	query: (fn: any) => fn,
	command: (_schema: any, fn: any) => fn,
	getRequestEvent: () => ({ locals })
}));

mock.module('$lib/server/ai/client', () => ({
	generateRecipes: () => {
		throw new Error('provider down');
	}
}));

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../prisma/db') : { db: null as never };
const { generateRecipes } = await import('./cook.remote.ts');

describe('cook remote — auth enforcement', () => {
	test('generateRecipes throws 401 when unauthenticated', async () => {
		locals = { user: null };
		try {
			await (generateRecipes as any)({ intent: 'use_inventory' });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});
});

describe.skipIf(!hasDb)('cook remote — provider failure', () => {
	const userId = 'test-cook-503';
	afterAll(async () => {
		await db.orm.Recipe.where((r: any) => r.userId.eq(userId)).delete();
	});

	test('a provider error becomes 503 and nothing is persisted', async () => {
		locals = { user: { id: userId } };
		try {
			await (generateRecipes as any)({ intent: 'explore' });
			throw new Error('expected 503');
		} catch (e: any) {
			expect(e.status).toBe(503);
		}
		const rows = await db.orm.Recipe.where((r: any) => r.userId.eq(userId)).all();
		expect(rows).toHaveLength(0);
	});
});
