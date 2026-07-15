#!/usr/bin/env bun
// Bump the beta Prisma Next stack and re-sync everything that must move with it:
// packages, version-matched agent skills, and the regenerated contract.
// Doubles as the first-time skill installer (writes shared .agents/skills/).
//   bun run prisma-next:update

import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Classic `prisma` left out — it tracks its own major; don't bump it blind.
const DEV_PACKAGES = ['prisma-next', '@prisma/dev'];
const PROD_PACKAGES = ['@prisma-next/postgres'];

// `extension-author` omitted: we consume Prisma Next, don't author extensions.
const PINNED_SKILL_SOURCE = 'prisma/prisma-next/skills'; // pinned to the lib version
const EXTRA_SKILL_SOURCES = ['prisma/prisma-next/skills/upgrade'];
const SKILL_AGENTS = ['universal']; // shared .agents/skills directory for every supported agent

function run(cmd) {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

run(`bun add --exact -D ${DEV_PACKAGES.map((p) => `${p}@latest`).join(' ')}`);
run(`bun add --exact ${PROD_PACKAGES.map((p) => `${p}@latest`).join(' ')}`);

// Re-register skills at the freshly-installed version so guidance can't drift.
const version = JSON.parse(readFileSync('node_modules/prisma-next/package.json', 'utf8')).version;
const agents = SKILL_AGENTS.join(' ');
run(`bunx skills@latest add ${PINNED_SKILL_SOURCE}#v${version} --agent ${agents} --skill '*' -y`);
for (const src of EXTRA_SKILL_SOURCES) {
  run(`bunx skills@latest add ${src} --agent ${agents} --skill '*' -y`);
}

run('bun run contract:emit');
run('bun run check');
run('bunx prisma-next migrate --show --from db');

console.log(`
✓ Prisma Next is now v${version} — skills re-registered, contract re-emitted, types and migration graph check.

Apply any version-specific source migrations from the prisma-next-upgrade skill before
considering the upgrade complete. If the contract artifacts or runtime changed, also run:
  • bun run db:update          # align your dev database with the contract
`);
