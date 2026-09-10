# Prisma 8 And Project Dependency Refresh

## Status And Scope

Updated 2026-09-10. Prisma 8 is the agreed target. The operator approved refreshing the whole MVP,
including current Prisma 8 release candidates, the newest working TypeScript/Svelte combination and
other dependencies. The first adoption stays on the existing PostgreSQL 17 service and volume;
PostgreSQL 18 and broader image refreshes are separate later changes, not Prisma 8 prerequisites.

This plan replaces the initial draft's deferrals of TypeScript 7, Better Auth 1.7 and routine
dependency updates. Those updates have been implemented and checked locally in the Prisma 8
candidate. It also replaces the obsolete claim that Better Auth 1.7.3 requires the issuer-column
migration from 1.7.0–1.7.2.

**The upgrade is not deployment-ready.** A standalone PostgreSQL 17 backup/restore implementation is
being prepared separately from the runtime upgrade. Synthetic backup/restore and fresh-database
checks do not replace the next operator gate: create a real VPS dump, copy it off-host, restore and
validate that exact dump in an isolated local PostgreSQL 17 database, then rehearse old-state
adoption. Production has not been changed.

## Branches And Skills

| Branch | Purpose | Boundary |
| --- | --- | --- |
| `docs/agent-workflow` | Merged worktree/simplicity rules | No app, dependency, schema or deployment change |
| `chore/database-backup` | Independently reviewable PostgreSQL 17 backup and restore tooling | No dependency, lockfile, Compose, schema, migration or runtime change |
| `chore/prisma-8-migration` — [PR 31](https://github.com/PhilippWuerfel/schlemmbot/pull/31) | Prisma 8, package refresh and eventual verified cutover | Existing sibling checkout `schlemmbot-prisma-8`; do not move it or deploy prematurely |

The candidate's published tip at this checkpoint is `1a743e0`; the later package/image changes and verification described below are local, uncommitted work. Do not assume checking out the current remote PR reproduces the tested candidate until those changes are published.

`main` still uses Prisma Next 0.14. Its runtime-matching skills remain necessary until the migration lands; refreshed legacy upgrade instructions are transition reference, not an instruction to ship Prisma Next 0.15/0.16/0.17 first. See the [skill guide](../../.agents/skills/README.md).

PR 33 merged the workflow guidance into `main` at `f3f49a2`. Its Git-history integration into the
dirty Prisma 8 candidate remains separate work: preserve the candidate's Prisma-8-specific setup,
synced skills and local changes rather than force-resetting or indiscriminately merging it.

Local agent configuration, browser auth state, dumps and test artifacts do not belong in the
backup-only PR. No worktree/branch/history cleanup or production change is implied by this plan.

## Verified Local Candidate

Earlier checks ran after coherent dependency groups; the final Prisma Dev/browser pass ran after the package baseline was stabilized.

| Area | Result |
| --- | --- |
| Prisma | CLI `8.0.0-rc.13`, runtime/SQL family `8.0.0-rc.8`, `@prisma/dev 0.25.2`; contract emit unchanged; fresh Prisma Dev baseline and verification passed |
| Frontend | Svelte `5.57.0`, Kit `2.70.3`, Vite `8.2.2`, svelte-check `4.7.6`; current UI/Tailwind packages; Lucide's observed typing failure fixed using `LucideIcon` |
| TypeScript | Native TypeScript `7.0.2` via `@typescript/native` alias and `svelte-check --tsgo`; TypeScript `~6.0.3` retained as the required compiler-API companion |
| Auth/runtime | Better Auth `1.7.3`, AI SDK `7.0.94`, Anthropic `4.0.50`, Sentry `10.73.0`, Nodemailer `10.0.1`, pg `8.23.0`, Zod `4.5.4`; focused checks passed; no auth schema/adapter change needed for the Better Auth update |
| Security baseline | Same-major overrides lodash `4.18.1` and valibot `1.4.2`; audit clean across 769 packages; three focused dependency tests/eight assertions passed |
| Build/tooling | Typecheck, placeholder production build, contract emit and frozen install passed; emitted contract/snapshot hashes unchanged |
| DB acceptance | `bun run db:verify` passed; `bun run test:db`: 76 tests/191 assertions, zero failures/skips |
| Application regression | `bun test src scripts/database-url.test.ts`: 213 tests across 38 files/925 assertions, zero failures/skips, including unauthenticated/wrong-owner cases; the DB tests overlap this corpus |
| Browser acceptance | Desktop 1280×900 and mobile 375×812: auth, recipe favorite/edit persistence, owner-side share create/open/revoke, inventory add/edit/remove, preferences and local mock recipe generation checked; no horizontal overflow |

Compatibility choices:

- Keep the tested TypeScript compiler-API/native-checker pairing.
- Keep cookie `1.1.1`: SvelteKit uses `parse`/`serialize`, which cookie 2 renames. Keep patched `@hono/node-server 1.19.17` unless a newer major is required and tested.
- Better Auth `1.7.3` does not require the issuer-column migration from `1.7.0–1.7.2`. Before production adoption, check the current upgrade guidance and duplicate `(providerId, accountId)` rows rather than applying an obsolete migration.

Known limits and observations:

- The build retained 32 Kysely circular-dependency warnings, two empty-chunk warnings and plugin timing notices. The dev server reported a Node `module.register()` deprecation.
- One initial Chromium session closed unexpectedly; a bounded reopen passed subsequent checks. Cause was not established. The final session had no page/console errors, HTTP 5xx, non-aborted request failures or detected paid-provider calls. Expected revoked-share 404/navigation aborts and the verbose password-form username advisory were recorded separately.
- Live AI/provider behavior, anonymous/visitor share import, passkeys, email delivery and fridge-photo scan were not tested.
- Browser and the isolated app/DB runner were stopped after review. Evidence remains gitignored in the candidate's `.playwright-cli/step1-audit-*` and `.playwright-cli/acceptance-20260909/` paths; these are local evidence, not committed automated browser coverage.

## Remaining Work — In Order

### 1. Package baseline — complete

- [x] Finish compatible lodash/valibot resolution without unrelated lockfile churn.
- [x] Verify audit, typecheck, build, contract hashes, frozen install and focused consumers.
- [x] Complete the separately requested current-candidate Prisma Dev/browser checks.

### 2. PostgreSQL 17 backup preparation

The agreed first step is one short implementation using explicit `pg_dump | gzip` backup and a
separate confirmed `gunzip | psql -v ON_ERROR_STOP=1` restore. It keeps the existing
`postgres:17-alpine` image and `pgdata` layout. It does not add an automatic restore container,
capacity framework, PostgreSQL 18 volume, retention, cron or remote synchronization.

- [x] Add the backup/list/restore script and one package caller independently of Prisma 8.
- [x] Add a focused synthetic integration test using the repository Compose file, task-scoped
  resources and dynamically allocated loopback ports.
- [x] Document VPS backup, private transfer, local integrity check and separate isolated restore.
- [ ] Merge and place the backup-only change on the VPS through the normal reviewed process.
- [ ] Create one real PostgreSQL 17 VPS backup, copy it off-host, run `gzip -t`, and restore that exact
  dump into a fresh isolated local PostgreSQL 17 database.
- [ ] Validate representative users, sessions, recipes, inventory and ownership in the restored copy.

Synthetic fixtures prove the script mechanics only. No production backup was accessed and no real
old-state dump has been accepted.

### 3. Existing-database adoption

- [ ] Rehearse old Prisma Next schema/marker adoption on the isolated PostgreSQL 17 copy: restore → verification → signing only for the expected old-marker mismatch → verification → normal migration path.
- [ ] Require structural mismatches to stop the procedure. Verify populated tables are not recreated and users, auth/session data, recipes, inventory and ownership are preserved.
- [ ] Reconcile the tested adoption commands with the candidate's `prisma.md` and ADR
  `0013-prisma-orm-8.md`. The generic backup runbook ships independently first.

### 4. Documentation and PR checks

- [ ] Integrate the merged workflow guidance and this updated plan into the dirty Prisma 8 candidate without discarding its local work.
- [ ] Update active setup/version docs; preserve historical ADRs and migration records. Retire superseded executable skill guidance as part of the Prisma 8 migration, not by breaking the still-Prisma-Next main branch.
- [ ] Add minimal non-deploying PR checks using Bun and isolated Postgres, without external SaaS credentials or changing production triggers.
- [ ] Update this plan with observed results and outstanding limits; run `bun run docs:check` and diff/link checks.

### 5. Final candidate review and PR resolution

- [ ] Repeat affected checks after subsequent implementation changes in the [pre-land order](../agent-rules/testing.md): typecheck, build, tests, DB integration, docs and core desktop/mobile flows.
- [ ] Review the complete candidate diff, including worker files, generated artifacts and the exact published revision. Report warnings and untested behavior rather than claiming universal coverage.
- [ ] Publish/update PR 31 only with commit/push approval; merge/deploy only after their respective gates.
- [ ] With approval, close PR 30 as superseded; resolve PR 17 as covered by the tested TypeScript pairing and PR 32 after confirming its applicable dependencies are covered. Do not merge their old Prisma dependencies wholesale. PR 29 is already closed.

### 6. Production — separate operator approval

- [ ] Confirm actual deployment/database state and create one verified off-host PostgreSQL 17 backup.
- [ ] Restore that dump locally, validate representative data and rehearse exact old-state adoption on the isolated copy.
- [ ] Agree the candidate revision, maintenance window and short, understandable recovery procedure. Do not assume zero-downtime requirements or add automation for hypothetical scenarios.
- [ ] With separate explicit approval, stop writes, take the final backup, perform verified one-time Prisma adoption on the existing PostgreSQL 17 service, then deploy and test the application.
- [ ] Preserve the PostgreSQL 17 volume and backup until separately approved cleanup. Restoring old data loses later writes; state that limitation plainly. Never run production `down -v`.

## Continue Here

The next operator action after the backup-only PR is reviewed and merged is to create one VPS dump,
download it, and restore that exact dump into a fresh isolated local PostgreSQL 17 database. Do not
sign an old marker or deploy Prisma 8 until that evidence is reviewed. Follow the updated
[simplicity rules](../agent-rules/agent-behavior.md) and keep the dirty sibling candidate in place.
