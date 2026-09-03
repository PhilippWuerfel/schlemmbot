/// <reference types="bun" />
// DB-integration test: the inventory model's owner filter must isolate users —
// one user cannot read, update, or delete another's rows. Run: `bun run test:db`.
//
// Each test uses its own unique owner ids so tests can't interfere with each
// other (or with residue from an interrupted prior run).

import { describe, test, expect, afterAll } from 'bun:test';

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../prisma/db') : { db: null as never };
const inventory = hasDb ? await import('./inventory') : (null as never);

const usedIds: string[] = [];

// InventoryItem now carries a real User FK, so a row's userId must point at an
// existing user. Create one per synthetic owner id before inserting its rows.
async function ensureUser(id: string) {
	const existing = await db.orm.public.User.where((u: any) => u.id.eq(id)).first();
	if (existing) return;
	const now = new Date().toISOString();
	await db.orm.public.User.create({
		id,
		name: id,
		email: `${id}@test.local`,
		emailVerified: false,
		createdAt: now,
		updatedAt: now
	});
}

async function owners(tag: string) {
	const a = `test-inv-${tag}-a`;
	const b = `test-inv-${tag}-b`;
	usedIds.push(a, b);
	await ensureUser(a);
	await ensureUser(b);
	return [a, b] as const;
}

describe.skipIf(!hasDb)('inventory model — owner isolation', () => {
	// Shared `db` is left open for other test files; bun closes the process.
	// Deleting the user cascades its inventory rows away.
	afterAll(async () => {
		for (const id of usedIds) {
			await db.orm.public.User.where((u: any) => u.id.eq(id)).delete();
		}
	});

	test('listForUser only returns the calling user’s rows', async () => {
		const [a, b] = await owners('list');
		await inventory.createForUser(a, { name: 'a-item' });
		await inventory.createForUser(b, { name: 'b-item' });

		const rows = await inventory.listForUser(a);
		expect(rows.map((i) => i.name)).toEqual(['a-item']);
	});

	test('updateForUser cannot touch another user’s row', async () => {
		const [a, b] = await owners('update');
		const item = await inventory.createForUser(a, { name: 'a-secret' });

		const result = await inventory.updateForUser(b, item.id, { name: 'hacked' });
		expect(result).toBeNull();

		const rows = await inventory.listForUser(a);
		expect(rows.find((i) => i.id === item.id)?.name).toBe('a-secret');
	});

	test('deleteForUser cannot delete another user’s row', async () => {
		const [a, b] = await owners('delete');
		const item = await inventory.createForUser(a, { name: 'a-keep' });

		const deleted = await inventory.deleteForUser(b, item.id);
		expect(deleted).toBe(false);

		const rows = await inventory.listForUser(a);
		expect(rows.some((i) => i.id === item.id)).toBe(true);
	});
});
