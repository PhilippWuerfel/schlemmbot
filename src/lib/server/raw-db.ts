import 'dotenv/config';
import { Pool } from 'pg';

/**
 * The raw-SQL escape hatch. Prisma Next has no user-facing raw-SQL lane, so the
 * few places that need hand-written SQL — currently the pg_trgm fuzzy ingredient
 * search and its extension/index provisioning (ADR 0008) — use this. It is a
 * SEPARATE pool from the Prisma Next runtime's (we tried sharing one pool via the
 * `pg:`/`binding` option, but that broke the runtime's marker read under Vite SSR;
 * a separate pool is the robust choice). This is the documented exception, not a
 * general-purpose second data layer; everything else uses the ORM (`$lib/server/db`).
 *
 * Same `DATABASE_URL` as the ORM, so it follows the active runtime profile.
 */
let pool: Pool | null = null;

export function rawDb(): Pool {
	if (!pool) {
		pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
	}
	return pool;
}
