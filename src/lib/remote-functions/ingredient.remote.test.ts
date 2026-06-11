/// <reference types="bun" />
// searchIngredients is session-gated but NOT owner-scoped (reference data is
// global). Verify the 401 path with no DB, and — when a DB is present — that an
// authed call returns ranked matches. `$app/server` is Vite-only, so we stub it:
// query/command unwrap to the raw handler (last arg, so the two-arg
// query(schema, handler) form works), and getRequestEvent feeds controlled locals.

import { describe, test, expect, mock } from 'bun:test';

const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });

mock.module('$app/server', () => ({
	query: (...args: any[]) => args[args.length - 1],
	command: (...args: any[]) => args[args.length - 1],
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));

const hasDb = Boolean(process.env['DATABASE_URL']);
const { searchIngredients } = await import('./ingredient.remote.ts');

describe('searchIngredients remote — auth + delegation', () => {
	test('throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (searchIngredients as any)({ term: 'tomate', locale: 'de' });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});

	test.skipIf(!hasDb)('authed returns ranked matches', async () => {
		setLocals({ id: 'test-user' });
		const rows = await (searchIngredients as any)({ term: 'tomate', locale: 'de', limit: 5 });
		expect(Array.isArray(rows)).toBe(true);
		expect(rows.length).toBeGreaterThan(0);
		expect(rows.length).toBeLessThanOrEqual(5);
		expect(rows.some((r: any) => r.nameDe.toLowerCase().includes('tomate'))).toBe(true);
	});
});
