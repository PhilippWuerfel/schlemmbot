#!/usr/bin/env bun
/**
 * Start a per-worktree Prisma Dev database (PGlite over the Postgres wire protocol)
 * for agent mode. The Prisma 8 CLI's `prisma dev` now runs Prisma Composer apps, so
 * the standalone database is started through `@prisma/dev`'s programmatic API.
 *
 * The server is `stateful` (data survives restarts) and runs in the foreground until
 * Ctrl+C. Name and ports derive from the branch/worktree so worktrees do not collide.
 *   bun run db:agent
 */

import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cwd } from 'node:process';
import { startPrismaDevServer } from '@prisma/dev';

function deriveName(): string {
	if (process.env.PRISMA_DEV_NAME) {
		return process.env.PRISMA_DEV_NAME.replace(/[^a-zA-Z0-9-]/g, '-');
	}
	try {
		const branch = execSync('git rev-parse --abbrev-ref HEAD', {
			encoding: 'utf8',
			stdio: ['ignore', 'pipe', 'ignore']
		}).trim();
		if (branch && branch !== 'HEAD') {
			return `schlemmbot-${branch.replace(/[^a-zA-Z0-9-]/g, '-').slice(0, 40)}`;
		}
	} catch {
		// not a git repo or detached
	}
	const dir = cwd().split('/').pop() || 'default';
	const hash = createHash('sha256').update(cwd()).digest('hex').slice(0, 8);
	return `schlemmbot-${dir}-${hash}`;
}

// Each server needs four ports (HTTP, database, shadow database, streams). Give every
// worktree its own block of four above Prisma Dev's defaults (51213–51216).
function pickBasePort(): number {
	if (process.env.PRISMA_DEV_DB_PORT) {
		return Number(process.env.PRISMA_DEV_DB_PORT) - 1;
	}
	const hash = createHash('sha256').update(cwd()).digest();
	return 52000 + (hash.readUInt16BE(0) % 200) * 4;
}

const name = deriveName();
const base = pickBasePort();

console.log(`Starting Prisma Dev database: name=${name} db-port=${base + 1}`);

const server = await startPrismaDevServer({
	name,
	persistenceMode: 'stateful',
	port: base,
	databasePort: base + 1,
	shadowDatabasePort: base + 2,
	streamsPort: base + 3
});

const databaseUrl = server.database.connectionString;

console.log('\n--- Agent database ready ---');
console.log(`PRISMA_DEV_NAME=${name}`);
console.log(`DATABASE_URL=${databaseUrl}`);
console.log("\nAdd to this worktree's .env:");
console.log('APP_ENV=agent');
console.log(`DATABASE_URL=${databaseUrl}`);
console.log('BETTER_AUTH_SECRET=dev-only-change-me');
console.log('\nThen apply the schema: bun run db:migrate');
console.log('Keep this process running; stop it with Ctrl+C. See docs/agent-workflows/worktrees.md');

async function shutdown() {
	await server.close();
	process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
