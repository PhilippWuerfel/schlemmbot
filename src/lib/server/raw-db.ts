import 'dotenv/config';
import { Pool } from 'pg';

/**
 * The raw-SQL escape hatch. The pg_trgm fuzzy ingredient search, extension/index
 * provisioning, and non-runtime seed scripts share this dedicated pg pool. This
 * is the documented exception, not a general-purpose second data layer;
 * everything else uses the Prisma ORM (`src/prisma/db.ts`).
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
