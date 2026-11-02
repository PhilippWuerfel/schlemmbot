#!/usr/bin/env bun
/**
 * Reset the dev/agent database: drop + recreate, then migrate + seed.
 * Refuses to run against production. Idempotent.
 *   bun run db:reset
 */

import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { resetDatabaseTarget } from './database-url.ts';

let target;
try {
	target = resetDatabaseTarget(process.env);
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
}
const { appEnv: APP_ENV, databaseName: dbName, adminUrl } = target;

console.log(`Resetting database "${dbName}" (APP_ENV=${APP_ENV})...`);

const client = new pg.Client({ connectionString: adminUrl });
await client.connect();
await client.query(
	`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
	[dbName]
);
const quotedDbName = `"${dbName.replaceAll('"', '""')}"`;
await client.query(`DROP DATABASE IF EXISTS ${quotedDbName}`);
await client.query(`CREATE DATABASE ${quotedDbName}`);
await client.end();
console.log(`Database "${dbName}" dropped and recreated`);

function run(cmd, args) {
	const result = spawnSync(cmd, args, { stdio: 'inherit', env: process.env });
	if (result.status !== 0) {
		console.error(`${cmd} ${args.join(' ')} failed (exit ${result.status})`);
		process.exit(result.status ?? 1);
	}
}

console.log('Running migrations...');
run('bunx', ['prisma', 'db', 'migrate', '--advance-ref', 'db']);

console.log('Seeding ingredients...');
run('bun', ['run', 'db:seed:ingredients']);

console.log('Seeding demo data...');
run('bun', ['run', 'db:seed']);

console.log('Done');
