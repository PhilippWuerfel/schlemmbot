/// <reference types="bun" />
// DB-integration test for the preferences model: upsertForUser must create then
// update a single row (no duplicates, no fabricated success), stay scoped to
// userId, and getForUser must degrade malformed Json columns instead of throwing.
// Run: `bun run test:db`.
//
// Each test uses its own unique userId so tests can't interfere with each other
// (or with residue from an interrupted prior run).

import { describe, test, expect, afterAll } from 'bun:test';

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../../prisma/db') : { db: null as never };
const prefs = hasDb ? await import('./userPreferences') : (null as never);

const usedIds: string[] = [];

// UserPreferences now carries a real User FK, so its userId must point at an
// existing user. Create one per synthetic owner id before inserting its row.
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

async function owner(tag: string) {
	const id = `test-prefs-${tag}`;
	usedIds.push(id);
	await ensureUser(id);
	return id;
}

describe.skipIf(!hasDb)('userPreferences model', () => {
	// Shared `db` is left open for other test files; bun closes the process.
	// Deleting the user cascades its preferences row away.
	afterAll(async () => {
		for (const id of usedIds) {
			await db.orm.public.User.where((u: any) => u.id.eq(id)).delete();
		}
	});

	test('upsertForUser creates a row on first save, then updates it in place', async () => {
		const id = await owner('upsert');

		const created = await prefs.upsertForUser(id, {
			dietary: 'vegan',
			excludedIngredients: ['peanuts'],
			householdSize: 2,
			timeBudget: 'quick'
		});
		expect(created.dietary).toBe('vegan');
		expect(created.excludedIngredients).toEqual(['peanuts']);

		const updated = await prefs.upsertForUser(id, {
			dietary: 'vegetarian',
			excludedIngredients: [],
			householdSize: 4,
			timeBudget: 'normal'
		});
		expect(updated.dietary).toBe('vegetarian');
		expect(updated.householdSize).toBe(4);

		// getForUser reflects the persisted update — and only one row exists.
		const read = await prefs.getForUser(id);
		expect(read?.dietary).toBe('vegetarian');
		const count = await db.orm.public.UserPreferences.where((p: any) => p.userId.eq(id)).all();
		expect(count.length).toBe(1);
	});

	test('upsertForUser preserves a language set via the toggle (never wipes it)', async () => {
		const id = await owner('language');

		// The user picks German via the toggle — the sole language writer.
		await prefs.setLanguageForUser(id, 'de');

		// Saving the preferences form (which never carries language) must NOT clear it.
		const saved = await prefs.upsertForUser(id, {
			dietary: 'vegan',
			excludedIngredients: ['peanuts'],
			householdSize: 2,
			timeBudget: 'quick'
		});
		expect(saved.language).toBe('de');
		expect((await prefs.getForUser(id))?.language).toBe('de');

		// A fresh row (no prior language) is created with a null language.
		const fresh = await owner('language-fresh');
		const created = await prefs.upsertForUser(fresh, { excludedIngredients: [] });
		expect(created.language).toBeNull();

		// A wrong-shape non-null value is not equivalent to an unset language.
		await db.orm.public.UserPreferences.where((p: any) => p.userId.eq(id)).update({
			language: 'fr' as any
		});
		await expect(prefs.getForUser(id)).rejects.toThrow();
	});

	test('setLanguageForUser updates only language, preserving the other fields', async () => {
		const id = await owner('set-language');

		// Seed a full set of preferences via the form path.
		await prefs.upsertForUser(id, {
			dietary: 'vegan',
			excludedIngredients: ['peanuts'],
			householdSize: 3,
			timeBudget: 'quick'
		});

		// The toggle path writes only language — the rest must survive untouched.
		await prefs.setLanguageForUser(id, 'de');

		const read = await prefs.getForUser(id);
		expect(read?.language).toBe('de');
		expect(read?.dietary).toBe('vegan');
		expect(read?.excludedIngredients).toEqual(['peanuts']);
		expect(read?.householdSize).toBe(3);
		expect(read?.timeBudget).toBe('quick');
	});

	test('setLanguageForUser creates a minimal row when the user has none yet', async () => {
		const id = await owner('set-language-fresh');

		await prefs.setLanguageForUser(id, 'de');

		const read = await prefs.getForUser(id);
		expect(read?.language).toBe('de');
		expect(read?.dietary).toBeNull();
		expect(read?.excludedIngredients).toEqual([]);
	});

	test('getForUser treats the legacy omnivore value as no preference', async () => {
		const id = await owner('legacy-omnivore');

		await db.orm.public.UserPreferences.create({
			id: crypto.randomUUID(),
			userId: id,
			dietary: 'omnivore',
			excludedIngredients: [],
			householdSize: null,
			timeBudget: null
		});

		expect((await prefs.getForUser(id))?.dietary).toBeNull();
	});

	test('upsertForUser is scoped to userId — one user cannot overwrite another', async () => {
		const a = await owner('scope-a');
		const b = await owner('scope-b');

		await prefs.upsertForUser(a, { dietary: 'vegan', excludedIngredients: [] });
		await prefs.upsertForUser(b, { dietary: 'pescetarian', excludedIngredients: [] });

		const readA = await prefs.getForUser(a);
		expect(readA?.dietary).toBe('vegan');
	});

	test('getForUser rejects wrong-shaped non-null persisted values', async () => {
		const id = await owner('degrade');

		// Write values that bypass the input schema, simulating legacy/wrong-shape
		// data: a dietary outside the enum, and excluded ingredients as a (valid JSON) object
		// rather than a string[]. Neither is equivalent to an absent preference.
		await db.orm.public.UserPreferences.create({
			id: crypto.randomUUID(),
			userId: id,
			dietary: 'bogus-value',
			excludedIngredients: { unexpected: 'shape' } as any,
			householdSize: null,
			timeBudget: null
		});

		await expect(prefs.getForUser(id)).rejects.toThrow();
	});
});
