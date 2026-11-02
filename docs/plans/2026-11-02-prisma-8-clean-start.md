# Prisma ORM 8 Clean Start

## Scope and decisions

Owner request, 2026-11-02: finish Prisma ORM 8 on a new branch, without carrying over Prisma Next data. This is a pre-production project; uncomplicated fresh setup takes precedence over a backup/adoption cutover. No deployment, destructive old-resource cleanup, commit or push is implied.

Branch: `chore/prisma-8-clean-start`, based on `main` at `f3f49a2`. PRs 17, 30, 31, 34 and 37 were briefly inspected/listed. Reused the relevant migration/runtime/adapter changes from PR 31's `7ba0c5e` without creating a commit. The dirty sibling checkout was left untouched. No backup tooling, local unpublished changes or Prisma Next intermediate upgrades were imported.

The old [cutover plan](2026-09-08-prisma-8-production-cutover.md) is superseded for this task. The historical migration graph is preserved outside the active graph. Existing databases/volumes remain untouched; the new branch requires a new empty database.

## Instructions checked before implementation

- Read the owner's linked [existing PostgreSQL guide](https://www.prisma.io/docs/prisma-orm/add-to-existing-project/postgresql.md). Its infer/sign steps apply to retaining tables; this task instead replays a fresh baseline.
- Bootstrapped official skills with `bunx prisma init --skills=agents`, installed current ORM packages, then synced/re-read `.agents/skills/prisma-8/` (runtime rc.22) and relevant references. Removed legacy Prisma Next skills, lock/config and update command. Synced package instructions take precedence over remembered APIs, while repository Bun/security/no-automatic-commit rules remain binding.
- Current CLI is `8.0.0-rc.29`; ORM/runtime/toolchain is `8.0.0-rc.22`. Prisma ORM 8 is still an RC, not a stable release.

## Conflicts and resolutions

1. **CLI/runtime publication mismatch.** CLI rc.29 brings toolchain rc.21; the latest runtime is rc.22. `contract emit` failed with `CLI.UNEXPECTED: Cannot use 'in' operator to search for 'kind' in typeChoice`. Exact-pin the direct toolchain and override its transitive resolution to rc.22. Emission then passed; `bun why @prisma/orm-framework` showed one ORM version. A regression test checks CLI/runtime alignment.
2. **Current runtime and contract APIs differ from PR 31.** Use `contractFromJson<Contract>()` and `postgres({ contract })`, a `// use prisma-8` header, and an explicit timestamp alias replacing removed field presets. Keep domain timestamp strings and Better Auth's conversion boundary. No auth provider/session model or ownership change.
3. **Storage names now default differently.** Explicit `@@map` preserves the lower-camel tables used by raw SQL and seeds. Two redundant named indexes were removed because unique constraints already cover them.
4. **Vite plugin packaging differs from skill examples.** Standalone package names return registry 404; the actual official export is `@prisma/orm-toolchain/vite-plugin-contract-emit`. Use that export, plus explicit contract emission in the build script.
5. **Extension migration API changed.** The old free `createExtension('pg_trgm')` fails during self-emission. Use `this.createExtension({ schema: 'public', extension: 'pg_trgm' })`; retain the two operator-class `rawSql` indexes and self-emit the migration artifacts.
6. **Dependency refresh.** Updated within current declared ranges rather than introducing SvelteKit 3/TypeScript 7/Sentry 11 migrations. Fixed Lucide's nav type to `LucideIcon`. Upgraded Nodemailer to 10.3.1 (bundled types) and patched Hono/adapter, lodash and valibot overrides. No PostgreSQL major upgrade: supported PostgreSQL 17 keeps this task independent of a PG17→18 cutover.
7. **Historical cutover guidance conflicts with new scope.** Updated active rules, operator docs and ADR 0013 to fresh-database setup. The older plan is retained with a superseded banner, not silently erased.
8. **Container form origin.** The initial browser login returned SvelteKit's CSRF 403 because the verification container lacked `ORIGIN`. Setting it to the public test URL fixed login without weakening CSRF. Added `ORIGIN` to the production env example; it must match the public URL. No auth policy changed.
9. **Fresh CI needs reference seeds.** A full PostgreSQL run initially had one failing ingredient-search test because that pre-existing test expects real tomato reference data. Added the normal ingredient seed to the new non-deploying PR workflow. Both fresh profiles then passed all 216 relevant app/setup/URL tests. No test was skipped or weakened.
10. **Local verification tooling.** The browser CLI defaults to absent Google Chrome; used installed Chromium via a gitignored local config. One initial Vite dependency-optimization reload aborted login; the bounded repeat after optimization passed. A Docker export command exceeded its tool timeout after naming the image; the completed image was inspected and its seed was run successfully. A bare local production build also hit the existing SMTP-required guard; the documented build-only SMTP placeholder (as in Dockerfile) passed. These did not require application workarounds.

## Verification

- `bun install --frozen-lockfile`: passed; skills already up to date.
- `bun run check`: zero errors/warnings.
- Production build with the Dockerfile's build-only auth/SMTP placeholders: passed.
- `bun test src scripts/database-url.test.ts`: **216 passed, 932 assertions, no failures/skips**, independently on PGlite and Docker PostgreSQL **17.11**. Includes unauthenticated/wrong-owner paths and the three new setup/pin/skill regression tests.
- `bun run test:db`: **76 passed, 191 assertions**, independently on PGlite and PostgreSQL (overlaps the 216-test corpus).
- Fresh 41-operation baseline, schema/marker verify and migration status: passed. Repeated migrate: no operations, on host and in the migrate image. Migration self-emission and contract hashes are repeatable.
- PGlite reference seed (3,040 ingredients) and demo seed: passed. Helper rediscovery, stop/restart and persisted-contract verification: passed.
- Built actual Docker `migrate`, `seed` and `runtime` targets using the frozen lockfile. The non-root migrate image applied the baseline to a second empty PostgreSQL database. Confirmed `pg_trgm` and both GIN indexes directly before any seed fallback. Seed image inserted 3,040 ingredients; runtime healthcheck became healthy.
- Browser against the production-built container on PostgreSQL: guest redirect, login/logout, recipe read, favorite persistence, ingredient autocomplete, inventory create/reload persistence, preference save/reload, mock recipe generation and saved recipe read passed. Desktop 1280×900 and mobile 375×812; checked pages had no horizontal overflow. Final browser console: no errors/warnings.
- Browser against Vite/PGlite: login and authenticated SSR recipe read passed. Vite plugin emitted on startup and after a contract file-change event without restarting; contract hashes stayed unchanged.
- `bun run docs:check`, `git diff --check`: passed. Archived old migration files were byte-compared with `main`; no differences.
- Added `.github/workflows/check.yml` for non-deploying PR/main checks with isolated PostgreSQL, build, reference seed, affected regressions and docs gate. Its commands passed locally; GitHub execution is not claimed.

## Remaining limits and follow-ups

- `bun audit`: **5 findings (2 moderate, 3 low), no high/critical**. SvelteKit 2 has two low advisories (GHSA-pfhg-q3qv-9q6r, GHSA-27mw-82g8-phjj); transitive deepmerge has one low (GHSA-gcqx-w48m-w2h4); glob and minimatch each have one moderate (GHSA-3g3m-2fjr-6pw4, GHSA-g3hv-75wg-m249). No clean-audit claim: a framework-major update/upstream tooling refresh or compatibility-tested transitive overrides remain separate follow-ups.
- Build retains 32 Kysely circular-dependency warnings, two empty-chunk warnings and plugin timing notices. Node 26.8.1 dev server reports `module.register()` deprecation. The dev seed warns about the intentionally weak development secret. The migrate image warns that agent skills are not copied into that operational image; migrations still pass.
- No live AI/provider calls, real mail delivery, passkeys, production deployment, PG major upgrade or old-data adoption was tested/performed. Browser checks are interactive evidence, not a new automated E2E suite.
- All task browser/app/database processes are stopped after verification. The isolated verification volume and image tags are retained, not pruned. The branch's gitignored `.env` points at its own persisted PGlite database; `bun run db:agent` restarts it. Old databases, dirty sibling worktree and pre-existing untracked `.pi/` are untouched.
- The owner subsequently requested a PR, authorizing the implementation commit and publication of this branch. Merge and deployment still require separate approval.
