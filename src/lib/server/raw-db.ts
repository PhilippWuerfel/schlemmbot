import type { Pool } from 'pg';
import { pool } from '../../prisma/db';

/**
 * The raw-SQL escape hatch. Prisma Next has no user-facing raw-SQL lane, so the
 * few places that need hand-written SQL — currently the pg_trgm fuzzy ingredient
 * search and its index/extension provisioning (ADR 0008) — reach for this. It is
 * the SAME `pg.Pool` Prisma Next runs on (handed to it via the `pg:` binding in
 * `src/prisma/db.ts`), not a second connection pool. This is the documented
 * exception, not a general-purpose second data layer; everything else goes
 * through the Prisma Next ORM (`$lib/server/db`).
 */
export function rawDb(): Pool {
	return pool;
}
