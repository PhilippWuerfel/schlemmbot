import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d';
import contractJson from './contract.json' with { type: 'json' };

// Prisma builds and owns its connection pool from the URL. We deliberately
// do NOT hand it a pg.Pool we constructed: importing `pg` into this module (which
// is in the SSR graph) and passing the pool via the `pg:`/`binding` option broke
// the runtime's marker read under Vite SSR + node (it worked under bun, masking
// it). The raw-SQL escape hatch keeps its OWN separate pool in raw-db.ts.
export const contract = contractFromJson<Contract>(contractJson);

export const db = postgres({
	contract,
	url: process.env['DATABASE_URL']!
});
