import 'dotenv/config';
import postgres from '@prisma-next/postgres/runtime';
import type { Contract } from './contract.d';
import contractJson from './contract.json' with { type: 'json' };

// Prisma Next builds and owns its connection pool from the URL. We deliberately
// do NOT hand it a pg.Pool we constructed: importing `pg` into this module (which
// is in the SSR graph) and passing the pool via the `pg:`/`binding` option broke
// the runtime's marker read under Vite SSR + node (it worked under bun, masking
// it). The raw-SQL escape hatch keeps its OWN separate pool in raw-db.ts.
export const db = postgres<Contract>({
	contractJson,
	url: process.env['DATABASE_URL']!
});
