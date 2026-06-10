import { Pool } from 'pg';
import postgres from '@prisma-next/postgres/runtime';
import type { Contract } from './contract.d';
import contractJson from './contract.json' with { type: 'json' };

// One shared pg.Pool, owned here. Prisma Next runs on it via its `pg:` binding,
// and the raw-SQL escape hatch (pg_trgm search — ADR 0008) reuses the SAME pool
// instead of opening a second one. Because the pool is ours, `db.close()` does
// NOT end it (Prisma Next only closes what it constructs) — scripts that need a
// clean exit call `await pool.end()` themselves. node-postgres connects lazily,
// so constructing the pool here keeps the import-before-connect property.
export const pool = new Pool({ connectionString: process.env['DATABASE_URL'] });

export const db = postgres<Contract>({ contractJson, pg: pool });
