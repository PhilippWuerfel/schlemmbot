#!/usr/bin/env bun
// Update the Prisma Next stack (still in beta) and everything that must move
// with it: the packages, the version-matched agent skills, and the regenerated
// contract artifacts. One command keeps lib + skills + generated types in sync.
//
//   bun run prisma-next:update
//
// Also doubles as the first-time skill installer: on a repo without
// `.agents/skills/`, this creates it (+ skills-lock.json) at the installed
// version. Skills land in the shared `.agents/skills/` dir (docs:check-safe),
// never in agent-private dirs.

import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Packages kept in lockstep with the Prisma Next release. Classic `prisma` is
// left out on purpose — it tracks its own major and we don't want a blind jump.
const DEV_PACKAGES = ['prisma-next', '@prisma/dev']; // CLI + agent-mode dev server
const PROD_PACKAGES = ['@prisma-next/postgres']; // runtime client

// Skill sources to (re)register. `extension-author` is intentionally omitted:
// schlemmbot consumes Prisma Next, it doesn't author extensions — installing it
// would just bloat agent context. Add it back here if that ever changes.
const PINNED_SKILL_SOURCE = 'prisma/prisma-next/skills'; // pinned to the lib version
const EXTRA_SKILL_SOURCES = ['prisma/prisma-next/skills/upgrade']; // unpinned (latest)
const SKILL_AGENTS = ['cursor', 'claude-code', 'codex']; // OpenCode reads the shared dir

function run(cmd) {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

// 1) Bump the Prisma Next packages to latest.
run(`bun add -D ${DEV_PACKAGES.map((p) => `${p}@latest`).join(' ')}`);
run(`bun add ${PROD_PACKAGES.map((p) => `${p}@latest`).join(' ')}`);

// 2) Re-register agent skills at the freshly-installed version so the guidance
//    never drifts from the runtime. Mirrors the command `prisma-next init`
//    prints, translated to bunx.
const version = JSON.parse(readFileSync('node_modules/prisma-next/package.json', 'utf8')).version;
const agents = SKILL_AGENTS.join(' ');
run(`bunx skills@latest add ${PINNED_SKILL_SOURCE}#v${version} --agent ${agents} --skill '*' -y`);
for (const src of EXTRA_SKILL_SOURCES) {
  run(`bunx skills@latest add ${src} --agent ${agents} --skill '*' -y`);
}

// 3) Regenerate contract artifacts — their format can change between betas.
run('bun run contract:emit');

// 4) Typecheck the result.
run('bun run check');

console.log(`
✓ Prisma Next is now v${version} — skills re-registered, contract re-emitted, types check.

If the contract artifacts or runtime changed, finish the upgrade with:
  • bun run db:update          # align your dev database with the contract
  • the prisma-next-upgrade skill — read it for any breaking-change steps
`);
