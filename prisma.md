# Prisma ORM 8 Operator Guide

This project uses Prisma ORM 8's contract-first Postgres stack. The migration explicitly approves and exact-pins:

- `prisma` 8.0.0-rc.12 for CLI and contract/migration tooling
- `@prisma/orm-postgres` 8.0.0-rc.8 for runtime, ORM queries, and migration APIs

Use Bun only: repository scripts through `bun run`, and `bunx prisma ...` only when no script exists.

## Contract and configuration

The source contract is [`src/prisma/contract.prisma`](src/prisma/contract.prisma). [`prisma.config.ts`](prisma.config.ts) loads `.env`, selects the Postgres ORM target, points Prisma at the contract, and enables skill synchronization checks.

Run:

```bash
bun run contract:emit
```

Commit the source contract and both generated artifacts:

- `src/prisma/contract.json`
- `src/prisma/contract.d.ts`

Do not hand-edit generated artifacts.

## Runtime and queries

[`src/prisma/db.ts`](src/prisma/db.ts) creates the client with `@prisma/orm-postgres/runtime`, the emitted contract, and `DATABASE_URL`. Application database access stays server-side and normally belongs in `src/lib/server/models/`.

Use the namespace-qualified Prisma 8 ORM surface:

```ts
const recipes = await db.orm.public.Recipe
  .select('id', 'title')
  .where({ userId })
  .orderBy((recipe) => recipe.title.asc())
  .all();
```

Load [`.agents/skills/prisma-8`](.agents/skills/prisma-8/SKILL.md) and its matching reference before changing contracts, migrations, queries, or runtime wiring. [`.agents/skills/prisma-composer`](.agents/skills/prisma-composer/SKILL.md) is also officially synced but applies only to Prisma Composer work.

## Fresh database

The current migration graph starts with the Prisma 8 baseline under `migrations/app/`. For a new agent, dev, test, or production database:

```bash
bun run db:migrate
bun run db:verify
```

Then run the appropriate seed command. Do not initialize a fresh shared or production database with `db:init`; replay the committed graph.

## Contract change workflow

1. Edit `src/prisma/contract.prisma`.
2. Run `bun run contract:emit` and commit both generated contract artifacts.
3. Run `bun run migration:plan` to author a migration from the checked-in `db` ref.
4. Review `migration.ts`, `ops.json`, `migration.json`, and referenced snapshots. Resolve any generated data-transform placeholders and re-emit as directed by the synced Prisma 8 skill.
5. Inspect the path with `bun run migration:show`.
6. Apply it to an isolated database with `bun run db:migrate` and verify with `bun run db:verify`.
7. Commit the migration package, snapshots, and ref update with the contract change.

`bun run db:update` is acceptable only for disposable solo iteration. It writes no replayable migration and is not a production or shared-database deployment path.

## One-time upgrade of an existing Prisma Next database

Prisma Next 0.14 and Prisma ORM 8 use incompatible contract markers. An existing database may already match the emitted Prisma 8 contract structurally while still failing verification because its marker belongs to the old system. Each existing Prisma Next-managed database must be adopted exactly once before normal Prisma 8 deploys:

1. Take and validate a database backup with [`scripts/backup-production-db.sh`](scripts/backup-production-db.sh), copy it off-host, and follow the [production backup runbook](docs/operations/production-database-backup.md). Confirm `DATABASE_URL` points at the intended environment.
2. Run `bun run contract:emit` so verification uses the committed Prisma 8 contract.
3. Run `bun run db:verify`. The initial marker-mismatch failure is expected; any structural schema mismatch is not. Stop and investigate if the failure is more than the old marker.
4. Run `bunx prisma db sign`. This command verifies the live schema against the emitted contract before updating the marker; it refuses to sign a structurally incompatible database.
5. Run `bun run db:verify` again and require success.
6. Run `bun run db:migrate` for the normal reviewed migration path. With the schema at the new baseline, this should not recreate application tables.

`db sign` is not a routine deployment command and must never be used to suppress unexplained drift. Record completion per environment so the one-time step is not repeated.

The previous Prisma Next migration graph is retained for audit/history under [`docs/archive/prisma-next-migrations/`](docs/archive/prisma-next-migrations/). It is not an executable input to Prisma 8; fresh databases use the new baseline.

## Command reference

| Command | Purpose |
|---|---|
| `bun run db:agent` | Start or discover the worktree's database through programmatic `@prisma/dev` |
| `bun run contract:emit` | Regenerate committed contract artifacts |
| `bun run migration:plan` | Author a migration package |
| `bun run migration:status` | Inspect migration state |
| `bun run migration:show` | Show the migration path without applying it |
| `bun run db:migrate` | Apply the committed migration graph and advance the `db` ref |
| `bun run db:verify` | Verify schema and marker |
| `bunx prisma db sign` | One-time marker adoption after backup and expected old-marker verification failure |
