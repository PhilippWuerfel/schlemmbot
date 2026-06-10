/// <reference types="bun" />
// DB-integration test for the global ingredient reference search (ADR 0008).
// Reference data is owned by no user, so there is no owner-isolation concern
// here; instead we prove the pg_trgm ranking (bilingual match, raw-first, limit)
// and the ON CONFLICT upsert idempotency the seed relies on.
//
// Rows use a distinctive "Zztest" stem so they cannot collide with real seeded
// BLS data, and are torn down by their blsCode prefix. Run: `bun run test:db`.

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';

const hasDb = Boolean(process.env['DATABASE_URL']);
const { rawDb } = hasDb ? await import('../raw-db') : { rawDb: null as never };
const ingredient = hasDb ? await import('./ingredient') : (null as never);

const PREFIX = 'ZZTEST-';

type Row = { code: string; de: string; en: string; raw: boolean };

async function insert(rows: Row[]) {
	const db = rawDb();
	for (const r of rows) {
		await db.query(
			`INSERT INTO ingredient (id, "blsCode", "nameDe", "nameEn", "isRaw")
			 VALUES ($1, $2, $3, $4, $5)
			 ON CONFLICT ("blsCode") DO UPDATE SET
			   "nameDe" = EXCLUDED."nameDe", "nameEn" = EXCLUDED."nameEn", "isRaw" = EXCLUDED."isRaw"`,
			[`ing-${r.code}`, r.code, r.de, r.en, r.raw]
		);
	}
}

describe.skipIf(!hasDb)('ingredient model — pg_trgm search', () => {
	beforeAll(async () => {
		await ingredient.ensureTrigramSearch();
		await rawDb().query(`DELETE FROM ingredient WHERE "blsCode" LIKE $1`, [`${PREFIX}%`]);
		await insert([
			{ code: `${PREFIX}RAW`, de: 'Zztomate roh', en: 'Zztomato raw', raw: true },
			{ code: `${PREFIX}COOKED`, de: 'Zztomate gekocht', en: 'Zztomato cooked', raw: false },
			{ code: `${PREFIX}OTHER`, de: 'Zzkartoffel', en: 'Zzpotato', raw: true }
		]);
	});

	afterAll(async () => {
		await rawDb().query(`DELETE FROM ingredient WHERE "blsCode" LIKE $1`, [`${PREFIX}%`]);
	});

	test('a German term matches German names', async () => {
		// Exact/prefix hits on the active-locale name outrank the fuzzy tail, so
		// our synthetic German row surfaces even amid real trigram-similar data.
		const rows = await ingredient.searchForTerm('zztomate', 'de', 8);
		expect(rows.map((r) => r.nameDe)).toContain('Zztomate roh');
	});

	test('an English term matches English names', async () => {
		const rows = await ingredient.searchForTerm('zztomato', 'en', 8);
		expect(rows.map((r) => r.nameEn)).toContain('Zztomato raw');
	});

	test('typo-tolerant: a misspelling still surfaces the match (trigram)', async () => {
		const rows = await ingredient.searchForTerm('zztomatte', 'de', 8);
		expect(rows.map((r) => r.nameDe)).toContain('Zztomate roh');
	});

	test('raw ranks above a non-raw match for the same term', async () => {
		const rows = await ingredient.searchForTerm('zztomate', 'de', 8);
		const rawIdx = rows.findIndex((r) => r.nameDe === 'Zztomate roh');
		const cookedIdx = rows.findIndex((r) => r.nameDe === 'Zztomate gekocht');
		expect(rawIdx).toBeGreaterThanOrEqual(0);
		expect(cookedIdx).toBeGreaterThanOrEqual(0);
		expect(rawIdx).toBeLessThan(cookedIdx);
	});

	test('limit is respected', async () => {
		const rows = await ingredient.searchForTerm('zztomate', 'de', 1);
		expect(rows.length).toBe(1);
	});

	test('empty or too-short terms return nothing', async () => {
		expect(await ingredient.searchForTerm('', 'de')).toEqual([]);
		expect(await ingredient.searchForTerm(' ', 'de')).toEqual([]);
		expect(await ingredient.searchForTerm('z', 'de')).toEqual([]);
	});

	test('upsert by blsCode is idempotent (same code → one row)', async () => {
		const code = `${PREFIX}IDEMP`;
		await insert([{ code, de: 'Zzlinse', en: 'Zzlentil', raw: true }]);
		await insert([{ code, de: 'Zzlinse', en: 'Zzlentil', raw: true }]);
		const { rows } = await rawDb().query(`SELECT count(*)::int AS n FROM ingredient WHERE "blsCode" = $1`, [code]);
		expect(rows[0].n).toBe(1);
	});
});
