# Prisma 8 And Project Dependency Refresh

> **Superseded (2026-11-02).** The operator decided that existing Prisma Next data need not be carried over. Prisma ORM 8 landed as a fresh start with a new baseline on branch `chore/prisma-orm-8` ([ADR 0013](../decisions/0013-prisma-orm-8.md), [`prisma.md`](../../prisma.md)). Existing data is carried over by a one-time manual data-only copy into a new PostgreSQL 18 database instead of in-place marker adoption: see [`prisma-8-cutover.md`](../operations/prisma-8-cutover.md). This plan is kept for traceability.

## Status And Scope

Updated 2026-09-09. Prisma 8 is the agreed target. The operator approved refreshing the whole MVP, including current Prisma 8 release candidates, the newest working TypeScript/Svelte combination, other dependencies and PostgreSQL/container images.

This plan replaces the initial draft's deferrals of TypeScript 7, Better Auth 1.7 and routine dependency updates. Those updates have now been implemented and checked locally. It also replaces the obsolete claim that Better Auth 1.7.3 requires the issuer-column migration from 1.7.0–1.7.2.

**The upgrade is not deployment-ready.** Local package and Prisma Dev/browser checks passed, but PostgreSQL 18, container, backup/restore and existing-database adoption checks remain open. Production has not been changed. Step 2 is paused for the operator's concrete backup input; discuss it before implementing or revising the backup workflow.

## Branches And Skills

| Branch | Purpose | Boundary |
| --- | --- | --- |
| `docs/agent-workflow` | Independently reviewable worktree/simplicity rules, pending skill refresh and this plan | No app, dependency, schema or deployment change |
| `chore/prisma-8-migration` — [PR 31](https://github.com/PhilippWuerfel/schlemmbot/pull/31) | Prisma 8, package refresh and eventual verified cutover | Existing sibling checkout `schlemmbot-prisma-8`; do not move it or deploy prematurely |

The candidate's published tip at this checkpoint is `1a743e0`; the later package/image changes and verification described below are local, uncommitted work. Do not assume checking out the current remote PR reproduces the tested candidate until those changes are published.

`main` still uses Prisma Next 0.14. Its runtime-matching skills remain necessary until the migration lands; refreshed legacy upgrade instructions are transition reference, not an instruction to ship Prisma Next 0.15/0.16/0.17 first. See the [skill guide](../../.agents/skills/README.md).

After the workflow PR merges, integrate its main-branch commit into the Prisma 8 candidate without discarding local work:

- Keep shared simplicity/worktree rules and reconcile this plan with the latest candidate status.
- Preserve Prisma-8-specific setup, pre-land commands and documentation; do not overwrite them with main's older Prisma Next lifecycle.
- Retain the candidate's synced `prisma-8` skill and its replacement of the old upgrade skill/`skills-lock.json`. Resolve legacy skill modify/delete or added-file conflicts explicitly; do not resurrect them through an indiscriminate merge.
- Run docs/diff checks and affected tests after integration. Never force-reset the dirty candidate to make a merge work.

Local agent configuration, browser auth state, dumps and test artifacts do not belong in this PR. No worktree/branch/history cleanup or production change is implied by the plan.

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

### 2. PostgreSQL, backup and containers — discuss backup input first

The DB/images worker's partial changes use `postgres:18-alpine`, a new `pgdata18` volume and `/var/lib/postgresql`. It reported PostgreSQL 17.11/18.6 and Bun 1.4.2 image checks, plus one PG17→PG18 synthetic dump/restore success. That is partial evidence, not acceptance of the current workflow.

The current uncommitted integration test creates a temporary project copy and uses broad cleanup, contrary to the agreed simplicity/local-testing rules. **Do not rerun it unchanged.** A later Compose validation attempt was aborted; it did not pass.

- [ ] Discuss the operator's actual backup conditions and agree the smallest concrete procedure. Revise the following details only after that discussion; no speculative backup framework or rollback automation.
- [ ] Use existing repository Compose files, installed Docker, isolated task resources and project-local artifacts. Host port 5432 belongs to another project; do not stop or reuse it.
- [ ] Validate Compose setup and the actual app image with the frozen package baseline.
- [ ] Verify the agreed dump/restore procedure into a fresh PostgreSQL 18 volume, data preservation, expected failure reporting and narrowly owned cleanup.
- [ ] Apply the fresh Prisma baseline on PostgreSQL 18, verify, seed and run DB tests.

Never mount an old PostgreSQL 17 data directory into PostgreSQL 18. No production resources are part of these local checks.

### 3. Existing-database adoption

- [ ] Rehearse old Prisma Next schema/marker adoption on isolated data: PG17 dump → fresh PG18 restore → verification → signing only for the expected old-marker mismatch → verification → normal migration path.
- [ ] Require structural mismatches to stop the procedure. Verify populated tables are not recreated and users, auth/session data, recipes, inventory and ownership are preserved.
- [ ] Reconcile the tested commands with the candidate's `prisma.md`, ADR `0013-prisma-orm-8.md` and `docs/operations/production-database-backup.md`. Those implementation documents belong to PR 31 and are not introduced by this workflow-only PR.

### 4. Documentation and PR checks

- [ ] Integrate the merged workflow/plan/skill changes using the branch boundaries above.
- [ ] Update active setup/version docs; preserve historical ADRs and migration records. Retire superseded executable skill guidance as part of the Prisma 8 migration, not by breaking the still-Prisma-Next main branch.
- [ ] Add minimal non-deploying PR checks using Bun and isolated Postgres, without external SaaS credentials or changing production triggers.
- [ ] Update this plan with observed results and outstanding limits; run `bun run docs:check` and diff/link checks.

### 5. Final candidate review and PR resolution

- [ ] Repeat affected checks after subsequent implementation changes in the [pre-land order](../agent-rules/testing.md): typecheck, build, tests, DB integration, docs and core desktop/mobile flows.
- [ ] Review the complete candidate diff, including worker files, generated artifacts and the exact published revision. Report warnings and untested behavior rather than claiming universal coverage.
- [ ] Publish/update PR 31 only with commit/push approval; merge/deploy only after their respective gates.
- [ ] With approval, close PR 30 as superseded; resolve PR 17 as covered by the tested TypeScript pairing and PR 32 after confirming its applicable dependencies are covered. Do not merge their old Prisma dependencies wholesale. PR 29 is already closed.

### 6. Production — separate operator approval

- [ ] Confirm actual deployment/database state and the agreed backup procedure. Obtain one verified off-host backup and restore/rehearse the exact adoption on an isolated copy.
- [ ] Agree the candidate revision, maintenance window and short, understandable recovery procedure. Do not assume zero-downtime requirements or add automation for hypothetical scenarios.
- [ ] With explicit approval, stop writes, take the final backup, restore into the new PG18 volume, perform verified one-time Prisma adoption, then deploy and test the application.
- [ ] Preserve the old PG17 volume and backup until separately approved cleanup. Restoring old data loses later writes; state that limitation plainly. Never run production `down -v`.

## Continue Here

The next action is the **backup discussion**, not a script rewrite or production command. Follow the updated [simplicity rules](../agent-rules/agent-behavior.md), preserve dirty work and keep the documentation PR independent of the runtime migration. Future worktrees follow [the shared workflow](../agent-rules/git-workflow.md); the existing sibling candidate stays in place.
