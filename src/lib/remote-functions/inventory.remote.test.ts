/// <reference types="bun" />
// Unauthenticated calls to the inventory remote functions must error(401).
// `$app/server` is Vite-only, so we stub it: query/command unwrap to the raw
// handler, and getRequestEvent feeds controlled locals. We do NOT mock the
// model — requireUser() throws before any model access, and mock.module leaks
// across files in one `bun test` run (it would break the DB model test).

import { describe, test, expect, mock } from 'bun:test';

// Shared-global locals (see preferences.remote.test.ts) — requireUser caches
// getRequestEvent from the first loader, so per-file closures don't reach it.
const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });

mock.module('$app/server', () => ({
	query: (fn: any) => fn,
	command: (_schema: any, fn: any) => fn,
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));

const { listInventory, addInventoryItem, addInventoryItems } = await import('./inventory.remote.ts');

describe('inventory remote functions — auth enforcement', () => {
	test('listInventory throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (listInventory as any)();
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});

	test('addInventoryItem throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (addInventoryItem as any)({ name: 'x' });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});

	test('addInventoryItems (batch) throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (addInventoryItems as any)({ items: [{ name: 'x' }] });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});
});
