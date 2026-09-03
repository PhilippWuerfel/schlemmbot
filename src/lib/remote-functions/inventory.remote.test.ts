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
	query: (fn: any) => (...args: any[]) => {
		const result = fn(...args);
		return Object.assign(result, { refresh: () => fn(...args) });
	},
	command: (_schema: any, fn: any) => fn,
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));

const hasDb = Boolean(process.env['DATABASE_URL']);
const { listInventory, addInventoryItem, addInventoryItems, deleteInventoryItem } = await import(
	'./inventory.remote.ts'
);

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

	test('deleteInventoryItem throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (deleteInventoryItem as any)({ id: crypto.randomUUID() });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});
});

describe.skipIf(!hasDb)('inventory remote functions — authenticated batch add', () => {
	test('creates every item for the authenticated user', async () => {
		const { db } = await import('../../prisma/db');
		const userId = `test-inventory-batch-${crypto.randomUUID()}`;
		const now = new Date().toISOString();
		await db.orm.public.User.create({
			id: userId,
			name: userId,
			email: `${userId}@test.local`,
			emailVerified: false,
			createdAt: now,
			updatedAt: now
		});

		try {
			setLocals({ id: userId });
			await (addInventoryItems as any)({
				items: [
					{ name: 'Apples', quantity: 2, unit: 'pieces' },
					{ name: 'Milk', quantity: 1, unit: 'l' }
				]
			});

			const rows = await db.orm.public.InventoryItem.select('name', 'userId')
				.where((item: any) => item.userId.eq(userId))
				.orderBy((item: any) => item.name.asc())
				.all();
			expect(rows).toEqual([
				{ name: 'Apples', userId },
				{ name: 'Milk', userId }
			]);
		} finally {
			await db.orm.public.User.where((user: any) => user.id.eq(userId)).delete();
		}
	});

	test('delete reports missing items and removes an owned item', async () => {
		const { db } = await import('../../prisma/db');
		const userId = `test-inventory-delete-${crypto.randomUUID()}`;
		const itemId = crypto.randomUUID();
		const now = new Date().toISOString();
		await db.orm.public.User.create({
			id: userId,
			name: userId,
			email: `${userId}@test.local`,
			emailVerified: false,
			createdAt: now,
			updatedAt: now
		});
		await db.orm.public.InventoryItem.create({
			id: itemId,
			userId,
			name: 'Apples',
			quantity: 2,
			unit: 'pieces'
		});

		try {
			setLocals({ id: userId });
			await (deleteInventoryItem as any)({ id: itemId });
			expect(await db.orm.public.InventoryItem.where({ id: itemId, userId }).first()).toBeNull();

			try {
				await (deleteInventoryItem as any)({ id: itemId });
				throw new Error('expected 404');
			} catch (error: any) {
				expect(error.status).toBe(404);
			}
		} finally {
			await db.orm.public.User.where((user: any) => user.id.eq(userId)).delete();
		}
	});
});
