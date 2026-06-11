#!/usr/bin/env bun
/**
 * Reset the dev/agent database: drop + recreate, then migrate + seed.
 * Refuses to run against production. Idempotent.
 *   bun run db:reset
 */

import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import pg from 'pg';

const APP_ENV = process.env.APP_ENV ?? 'dev';
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
	console.error('DATABASE_URL is not set');
	process.exit(1);
}

if (APP_ENV !== 'dev' && APP_ENV !== 'agent') {
	console.error(`Refusing to run: APP_ENV=${APP_ENV} (must be dev or agent)`);
	process.exit(1);
}

const url = new URL(DATABASE_URL);
const dbName = url.pathname.slice(1);
const adminUrl = `${url.protocol}//${url.username}:${url.password}@${url.host}/postgres`;

console.log(`Resetting database "${dbName}" (APP_ENV=${APP_ENV})...`);

const client = new pg.Client({ connectionString: adminUrl });
await client.connect();
await client.query(
	`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
	[dbName]
);
await client.query(`DROP DATABASE IF EXISTS "${dbName}"`);
await client.query(`CREATE DATABASE "${dbName}"`);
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
run('bunx', ['prisma-next', 'migrate']);

console.log('Seeding ingredients...');
run('bun', ['run', 'db:seed:ingredients']);

console.log('Seeding demo data...');
run('bun', ['run', 'db:seed']);

console.log('Done');
