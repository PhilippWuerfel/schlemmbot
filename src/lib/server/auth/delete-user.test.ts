/// <reference types="bun" />
// DB-integration tests for account deletion. Two layers:
//   1. the FK cascade itself — deleting a User row erases that user's recipes
//      (+ ingredients), inventory, and preferences, and leaves another user's
//      rows untouched (proves `onDelete: Cascade` and that it is owner-bounded).
//   2. the Better Auth `deleteUser` path end-to-end — correct password deletes
//      the user and cascades their data; a wrong password is rejected and the
//      data survives.
// Run: `bun run test:db`.
//
// Auth is built from the adapter directly (not ./index, which imports
// `$app/server` — Vite-only — and can't resolve under bun test).

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';

process.env['BETTER_AUTH_SECRET'] ||= 'test-only-secret-not-for-production-0123456789';
process.env['BETTER_AUTH_URL'] ||= 'http://localhost:5173';

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../prisma/db') : { db: null as never };

async function makeAuth() {
	const { betterAuth } = await import('better-auth');
	const { prismaAdapter } = await import('./adapter');
	return betterAuth({
		database: prismaAdapter,
		emailAndPassword: { enabled: true },
		user: { deleteUser: { enabled: true } },
		secret: process.env['BETTER_AUTH_SECRET'],
		baseURL: process.env['BETTER_AUTH_URL']
	});
}

const auth = hasDb ? await makeAuth() : (null as never);

// Seed one user plus a full set of owned rows (recipe + ingredient + inventory +
// preferences). Returns the ids so a test can assert their presence/absence.
async function seedUser(id: string, email: string) {
	const now = new Date().toISOString();
	await db.orm.public.User.create({
		id,
		name: 'Cascade Test',
		email,
		emailVerified: false,
		createdAt: now,
		updatedAt: now
	});
	await db.orm.public.Recipe.create({ id: `${id}-recipe`, title: 'r', userId: id, isFavorite: false });
	await db.orm.public.RecipeIngredient.create({
		id: `${id}-ing`,
		recipeId: `${id}-recipe`,
		name: 'salt',
		position: 0
	});
	await db.orm.public.InventoryItem.create({ id: `${id}-inv`, userId: id, name: 'rice' });
	await db.orm.public.UserPreferences.create({ id: `${id}-prefs`, userId: id, dietary: 'vegan' });
}

async function ownedCounts(id: string) {
	const [recipes, ingredients, inventory, prefs] = await Promise.all([
		db.orm.public.Recipe.where((r: any) => r.userId.eq(id)).all(),
		db.orm.public.RecipeIngredient.where((i: any) => i.recipeId.eq(`${id}-recipe`)).all(),
		db.orm.public.InventoryItem.where((i: any) => i.userId.eq(id)).all(),
		db.orm.public.UserPreferences.where((p: any) => p.userId.eq(id)).all()
	]);
	return {
		recipes: recipes.length,
		ingredients: ingredients.length,
		inventory: inventory.length,
		prefs: prefs.length
	};
}

describe.skipIf(!hasDb)('account deletion — FK cascade', () => {
	const A = 'test-del-cascade-a';
	const B = 'test-del-cascade-b';

	afterAll(async () => {
		// Idempotent cleanup in case an assertion aborted mid-test; cascade clears children.
		for (const id of [A, B]) await db.orm.public.User.where((u: any) => u.id.eq(id)).delete();
	});

	test('deleting a user row cascades their data and spares other users', async () => {
		await seedUser(A, 'cascade-a@example.com');
		await seedUser(B, 'cascade-b@example.com');

		// Sanity: both users start fully populated.
		expect(await ownedCounts(A)).toEqual({ recipes: 1, ingredients: 1, inventory: 1, prefs: 1 });

		await db.orm.public.User.where((u: any) => u.id.eq(A)).delete();

		// A's rows — including the two-level Recipe → RecipeIngredient — are gone.
		expect(await ownedCounts(A)).toEqual({ recipes: 0, ingredients: 0, inventory: 0, prefs: 0 });
		// B is untouched: the cascade is owner-bounded.
		expect(await ownedCounts(B)).toEqual({ recipes: 1, ingredients: 1, inventory: 1, prefs: 1 });
	});
});

describe.skipIf(!hasDb)('account deletion — Better Auth deleteUser', () => {
	const EMAIL = 'delete-user.test@example.com';
	const PASSWORD = 'sup3r-secret-pw';
	let cookie = '';
	let userId = '';

	async function clear() {
		const u = await db.orm.public.User.where((r: any) => r.email.eq(EMAIL)).first();
		if (u) await db.orm.public.User.where((r: any) => r.id.eq(u.id)).delete();
	}

	beforeAll(async () => {
		await clear();
		const res = await auth.api.signUpEmail({
			body: { email: EMAIL, password: PASSWORD, name: 'Delete Me' },
			asResponse: true
		});
		expect(res.status).toBe(200);
		cookie = (res.headers.get('set-cookie') ?? '').split(';')[0];
		const u = await db.orm.public.User.where((r: any) => r.email.eq(EMAIL)).first();
		userId = u!.id;
		// Give the account some owned data to prove it cascades away.
		await db.orm.public.Recipe.create({ id: `${userId}-recipe`, title: 'doomed', userId, isFavorite: false });
		await db.orm.public.InventoryItem.create({ id: `${userId}-inv`, userId, name: 'flour' });
		await db.orm.public.UserPreferences.create({ id: `${userId}-prefs`, userId, dietary: 'vegan' });
	});

	afterAll(async () => {
		await clear();
	});

	test('a wrong password is rejected and the account survives', async () => {
		await expect(
			auth.api.deleteUser({
				body: { password: 'definitely-wrong' },
				headers: new Headers({ cookie })
			})
		).rejects.toThrow();

		const stillThere = await db.orm.public.User.where((r: any) => r.id.eq(userId)).first();
		expect(stillThere).not.toBeNull();
		expect(await ownedCounts(userId)).toMatchObject({ recipes: 1, inventory: 1, prefs: 1 });
	});

	test('the correct password deletes the user and cascades their data', async () => {
		await auth.api.deleteUser({
			body: { password: PASSWORD },
			headers: new Headers({ cookie })
		});

		const gone = await db.orm.public.User.where((r: any) => r.id.eq(userId)).first();
		expect(gone).toBeNull();
		expect(await ownedCounts(userId)).toEqual({
			recipes: 0,
			ingredients: 0,
			inventory: 0,
			prefs: 0
		});
		// Better Auth also clears the user's sessions in its own flow.
		const sessions = await db.orm.public.Session.where((s: any) => s.userId.eq(userId)).all();
		expect(sessions).toHaveLength(0);
	});
});
