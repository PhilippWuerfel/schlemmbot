# Prisma ORM 8 In This Repository

Command reference for the data layer. Decisions and constraints: [ADR 0013](docs/decisions/0013-prisma-orm-8.md). Mechanics (contract, queries, migrations): the `prisma-8` skill, synced into `.agents/skills/prisma-8/` by `bun install`.

## Files

- `src/prisma/contract.prisma` — the data contract; edit this, never the emitted `contract.json` / `contract.d.ts`
- `src/prisma/db.ts` — runtime client (`db.orm.public.<Model>`, `db.sql.public.<table>`, `db.raw.sql`)
- `prisma.config.ts` — CLI configuration
- `migrations/` — migration graph, `app/refs/db.json` and `snapshots/`; commit all of it

## Commands

```bash
bun run contract:emit                     # after a contract edit (vite dev re-emits automatically)
bun run migration:plan --name <slug>      # plan a migration
bun run db:migrate                        # apply to your local DB and advance the db ref
bun run db:verify                         # DB matches the contract
bun run db:agent                          # per-worktree agent database (docs/agent-workflows/worktrees.md)
bun run db:reset                          # fresh local DB: migrate + seed (refuses production)
```

Production and CI run plain `bunx prisma db migrate`. The first Prisma 8 production tag deploy starts on an empty PostgreSQL 18 volume; see the [cutover runbook](docs/operations/prisma-8-cutover.md). **Never use `prisma db update` / `db init`**: they would drop the `pg_trgm` search indexes (ADR 0013).

## Upgrading

Pin compatible `prisma`, `@prisma/cli-engine` and `@prisma/orm-postgres` versions. Check that the CLI and runtime resolve the same `@prisma/orm-toolchain` version without an override. Run `bun install`, follow the skill's `references/upgrade-app.md`, then run `bun run contract:emit && bun run check && bun run test:db`.
