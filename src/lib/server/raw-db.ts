import 'dotenv/config';
import { Pool } from 'pg';

/**
 * The raw-SQL escape hatch for the pg_trgm fuzzy ingredient search and its
 * extension/index provisioning (ADR 0008). Kept on plain `pg` because the
 * ingredient seed runs as a lightweight script in its own container image without
 * the ORM contract. Prisma ORM 8 also has a typed raw lane (`db.raw.sql`), so new
 * hand-written SQL inside the app should prefer that. This is the documented
 * exception, not a general-purpose second data layer; everything else uses the
 * ORM (`$lib/server/db`).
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
