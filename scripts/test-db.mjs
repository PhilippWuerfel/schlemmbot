#!/usr/bin/env bun

import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { postgresDatabaseTarget } from './database-url.ts';

try {
	postgresDatabaseTarget(process.env.DATABASE_URL);
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
}

const result = spawnSync('bun', ['test', 'src/lib/server'], {
	stdio: 'inherit',
	env: process.env
});
process.exit(result.status ?? 1);
