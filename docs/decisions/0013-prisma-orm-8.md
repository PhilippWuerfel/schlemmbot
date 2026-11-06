# ADR 0013: Prisma ORM 8 as the ORM and Data-Contract Layer

## Status

Accepted. Supersedes [ADR 0003](./0003-prisma-next-orm.md).

## Context

ADR 0003 chose Prisma Next (0.x beta, packages `prisma-next` / `@prisma-next/*`). Prisma Next became **Prisma ORM 8**: the same contract-first model, published as `prisma@8` plus `@prisma/orm-postgres`, with a unified `prisma` CLI and agent skills shipped inside the installed packages. Continuing with Prisma Next minor upgrades would follow a discontinued line.

The project is pre-production, but the existing production data is kept. Prisma 8 cannot adopt a Prisma Next marker, so the old database is not migrated in place; its rows are transferred into a fresh database instead (see Decision).

## Decision

Use Prisma ORM 8 (Postgres façade `@prisma/orm-postgres`) as the sole ORM and data-contract layer for application and auth data.

- The contract is PSL in `src/prisma/contract.prisma` (first line `// use prisma-8`), configured by `prisma.config.ts` (`definePrismaConfig({ orm: ormConfig(...) })`), emitted to committed `contract.json` / `contract.d.ts` (`bun run contract:emit`; the Vite plugin re-emits during `vite dev`).
- Runtime access goes through `src/prisma/db.ts` (`postgres({ contract })`), re-exported as `$lib/server/db`.
- Models keep the pre-Prisma-8 physical table names via `@@map`, and the two unique constraints the app matches on keep their names via `map:`.
- The Prisma Next migration history is replaced by one fresh Prisma 8 baseline (`migrations/app/*_baseline`) with a committed `db` ref. Old databases are not adopted in place.
- Production moves to a new PostgreSQL 18 database (`pgdata18`) at the same time, because the data has to be dumped and restored anyway. The operator copies the `public` rows once by hand (data-only `pg_dump` into the freshly migrated database): [`prisma-8-cutover.md`](../operations/prisma-8-cutover.md). No transfer code is kept in the repository.
- Migrations are planned with `prisma migration plan` and applied with `prisma db migrate` (dev: `--advance-ref db`; CI/production: plain). `prisma db update` / `db init` are not used (see Consequences).
- Prisma agent skills are synced from the installed packages by `prisma skills sync` (`postinstall`) into the vendor-neutral `.agents/skills/` only and are gitignored, so they always match the installed version and upgrades produce no skill diff. The pinned `skills-lock.json` and copied `prisma-next-*` skills are retired.
- Agent mode keeps per-worktree PGlite via `@prisma/dev`'s programmatic server (`bun run db:agent`), because the Prisma 8 CLI's `prisma dev` now runs Prisma Composer apps.

## Hard Principles

- the schema is an explicit, emitted data contract, not implicit query strings
- the same logical data-access model works across all Postgres-backed profiles
- data access stays behind server-side domain services; the browser never queries directly
- user code imports only the `@prisma/orm-postgres/*` façade, never internal family/target packages
- release-candidate versions are pinned exactly and upgraded deliberately
- ORM choice changes require updating this ADR and synced docs

## Consequences

- The `pg_trgm` extension and `gin_trgm_ops` indexes (ADR 0008) cannot be declared in the rc.22 contract (`gin` takes no operator class; extensions need a pack). They are provisioned idempotently by the ingredient seed. `db migrate` and `db verify` tolerate them; `db update` would drop them, hence the migration-only workflow.
- `SqlQueryError` lives in an internal package, so unique-violation handling matches its documented shape (`kind`, `sqlState`, `table`, `constraint`) structurally.
- `prisma@8.0.0-rc.29` pins `@prisma/orm-toolchain@8.0.0-rc.21` while the runtime is `rc.22`; a package override aligns them until upstream does.
- Production and CI run `bunx prisma db migrate` in the `migrate` image (ADR 0009). The first Prisma 8 deploy must follow the cutover runbook; a plain tag deploy would start the app on the empty PostgreSQL 18 database.
- The baseline differs physically from the Prisma Next schema: timestamps are `timestamp(3)` (previously `timestamptz` with microseconds) and `recipe.steps` / `userPreferences.excludedIngredients` are `json` (previously `jsonb`). The data copy rounds timestamps to milliseconds; the app never wrote finer values.

## Current Defaults

- `prisma` `8.0.0-rc.29` (CLI, dev dependency), `@prisma/orm-postgres` `8.0.0-rc.22` (runtime), `@prisma/dev` `0.25.2` (agent database)
- operator reference: [`prisma.md`](../../prisma.md)
