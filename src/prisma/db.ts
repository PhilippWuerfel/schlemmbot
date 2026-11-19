import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d';
import contractJson from './contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

// Prisma ORM 8 builds and owns its connection pool from the URL. The raw `pg`
// escape hatch for the ingredient seed/search keeps its own pool in
// src/lib/server/raw-db.ts.
export const db = postgres({
	contract,
	url: process.env['DATABASE_URL']!
});
