/// <reference types="bun" />
// DB-integration test: the inventory model's owner filter must isolate users —
// one user cannot read, update, or delete another's rows. Run: `bun run test:db`.

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../prisma/db') : { db: null as never };
const inventory = hasDb ? await import('./inventory') : (null as never);

const USER_A = 'test-inv-user-a';
const USER_B = 'test-inv-user-b';

async function cleanup() {
	await db.orm.InventoryItem.where((i: any) => i.userId.eq(USER_A)).delete();
	await db.orm.InventoryItem.where((i: any) => i.userId.eq(USER_B)).delete();
}

describe.skipIf(!hasDb)('inventory model — owner isolation', () => {
	beforeAll(cleanup);
	// Shared `db` is left open for other test files; bun closes the process.
	afterAll(cleanup);

	test('listForUser only returns the calling user’s rows', async () => {
		await inventory.createForUser(USER_A, { name: 'a-item' });
		await inventory.createForUser(USER_B, { name: 'b-item' });

		const a = await inventory.listForUser(USER_A);
		expect(a.map((i) => i.name)).toEqual(['a-item']);
	});

	test('updateForUser cannot touch another user’s row', async () => {
		const item = await inventory.createForUser(USER_A, { name: 'a-secret' });

		// User B tries to update A's row by id — must affect nothing.
		const result = await inventory.updateForUser(USER_B, item.id, { name: 'hacked' });
		expect(result).toBeNull();

		const stillThere = await inventory.listForUser(USER_A);
		expect(stillThere.find((i) => i.id === item.id)?.name).toBe('a-secret');
	});

	test('deleteForUser cannot delete another user’s row', async () => {
		const item = await inventory.createForUser(USER_A, { name: 'a-keep' });

		const deleted = await inventory.deleteForUser(USER_B, item.id);
		expect(deleted).toBe(false);

		const stillThere = await inventory.listForUser(USER_A);
		expect(stillThere.some((i) => i.id === item.id)).toBe(true);
	});
});
