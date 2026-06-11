import { rawDb } from '../raw-db';

export type IngredientSuggestion = {
	id: string;
	nameDe: string;
	nameEn: string;
	isRaw: boolean;
};

export type IngredientLocale = 'de' | 'en';

// Below this length a query is too ambiguous to autocomplete usefully.
const MIN_TERM_LENGTH = 2;
// Trigram floor for fuzzy (typo-tolerant) matches. Prefix/substring hits are
// admitted separately via ILIKE, so this only governs the fuzzy tail.
const SIMILARITY_FLOOR = 0.2;

/** Escape LIKE wildcards so user input can't act as a pattern. */
function escapeLike(term: string): string {
	return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Fuzzy bilingual ingredient autocomplete, backed by pg_trgm (ADR 0008).
 *
 * Matches `term` against BOTH name columns (case-insensitive), then ranks:
 * exact match in the active-locale name > prefix > substring/word > pure
 * trigram similarity; ties broken by raw-first, then shorter name. Reference
 * data is global, so there is no owner filter here.
 */
export async function searchForTerm(
	term: string,
	locale: IngredientLocale,
	limit = 8
): Promise<IngredientSuggestion[]> {
	const q = term.trim();
	if (q.length < MIN_TERM_LENGTH) return [];

	// Locale picks which name leads the ranking. Identifiers are chosen from a
	// fixed set (never user input), so inlining them is safe; values are bound.
	const primary = locale === 'de' ? '"nameDe"' : '"nameEn"';
	const secondary = locale === 'de' ? '"nameEn"' : '"nameDe"';
	const like = escapeLike(q);

	const sql = `
		SELECT id, "nameDe", "nameEn", "isRaw"
		FROM ingredient
		WHERE ${primary} ILIKE '%' || $2 || '%'
		   OR ${secondary} ILIKE '%' || $2 || '%'
		   OR similarity(${primary}, $1) > $4
		   OR similarity(${secondary}, $1) > $4
		ORDER BY
			CASE
				WHEN lower(${primary}) = lower($1) THEN 0
				WHEN lower(${primary}) LIKE lower($2) || '%' THEN 1
				WHEN lower(${primary}) LIKE '%' || lower($2) || '%' THEN 2
				ELSE 3
			END,
			GREATEST(similarity(${primary}, $1), similarity(${secondary}, $1)) DESC,
			"isRaw" DESC,
			length(${primary}) ASC,
			${primary} ASC
		LIMIT $3`;

	const { rows } = await rawDb().query(sql, [q, like, limit, SIMILARITY_FLOOR]);
	return rows.map((r) => ({
		id: r.id as string,
		nameDe: r.nameDe as string,
		nameEn: r.nameEn as string,
		isRaw: r.isRaw as boolean
	}));
}

/**
 * Idempotently provision the pg_trgm extension and the GIN trigram indexes the
 * search relies on. PSL can't express an operator-class index, and this repo has
 * no formal migration packages, so the search infra is provisioned alongside the
 * reference data it serves: the ingredient seed calls this, and so do the tests.
 */
export async function ensureTrigramSearch(): Promise<void> {
	const db = rawDb();
	await db.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
	await db.query(
		'CREATE INDEX IF NOT EXISTS "ingredient_nameDe_trgm_idx" ON ingredient USING gin ("nameDe" gin_trgm_ops)'
	);
	await db.query(
		'CREATE INDEX IF NOT EXISTS "ingredient_nameEn_trgm_idx" ON ingredient USING gin ("nameEn" gin_trgm_ops)'
	);
}
