#!/usr/bin/env bun
/**
 * Seed the global ingredient reference table from the committed BLS 4.0 JSON
 * (tools/ingredients-ingest/out/ingredients.json). Idempotent: provisions the pg_trgm
 * search infra, then upserts every row by blsCode. Reference data is owned by no
 * user, so this runs in EVERY profile (it is part of a working app — ADR 0008).
 *   bun run db:seed:ingredients
 *
 * Contains data from the Bundeslebensmittelschlüssel 4.0, © Max Rubner-Institut,
 * CC BY 4.0.
 */

import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rawDb } from '../src/lib/server/raw-db.ts';
import { ensureTrigramSearch } from '../src/lib/server/models/ingredient.ts';

const here = dirname(fileURLToPath(import.meta.url));
const jsonPath = join(here, '..', 'tools', 'ingredients-ingest', 'out', 'ingredients.json');

/** @type {{ blsCode: string; nameDe: string; nameEn: string; isRaw: boolean; blsGroup: string | null }[]} */
const items = JSON.parse(readFileSync(jsonPath, 'utf8'));

// The raw-SQL escape-hatch pool — the same one ensureTrigramSearch() uses.
const pool = rawDb();

// Extension + GIN trigram indexes first, so a fresh DB has working search.
// The migration (migrations/app/20260610T1523_baseline) is now the source of
// truth for pg_trgm; this call is the idempotent fallback for any DB that
// reached tables via a non-migrate path (e.g. db update, old seeds).
await ensureTrigramSearch();

// Bulk upsert by blsCode in chunks (stays well under the 65535 bind-param cap).
// On conflict we refresh the names/flags but keep the original id + createdAt.
const CHUNK = 500;
let upserted = 0;
for (let start = 0; start < items.length; start += CHUNK) {
	const chunk = items.slice(start, start + CHUNK);
	const values = [];
	const rows = chunk.map((it, i) => {
		const b = i * 6;
		values.push(`ing-${it.blsCode}`, it.blsCode, it.nameDe, it.nameEn, it.isRaw, it.blsGroup);
		return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6})`;
	});
	await pool.query(
		`INSERT INTO ingredient (id, "blsCode", "nameDe", "nameEn", "isRaw", "blsGroup")
		 VALUES ${rows.join(', ')}
		 ON CONFLICT ("blsCode") DO UPDATE SET
		   "nameDe" = EXCLUDED."nameDe",
		   "nameEn" = EXCLUDED."nameEn",
		   "isRaw" = EXCLUDED."isRaw",
		   "blsGroup" = EXCLUDED."blsGroup"`,
		values
	);
	upserted += chunk.length;
}

// Prune entries the current ingest no longer produces (e.g. after a filter
// change), so a re-seed fully reflects the committed JSON. Ingredient is pure
// reference data with no relation into user tables, so pruning is unconstrained.
const codes = items.map((it) => it.blsCode);
const pruned = await pool.query('DELETE FROM ingredient WHERE "blsCode" <> ALL($1::text[])', [codes]);

const { rows } = await pool.query('SELECT count(*)::int AS n FROM ingredient');
console.log(
	`Seeded ${upserted} ingredients (pruned ${pruned.rowCount} stale; table now holds ${rows[0].n})`
);

await pool.end();
