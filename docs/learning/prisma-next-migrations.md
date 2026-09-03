# Prisma 8 Migrations and Deploy

The filename is retained so older learning links keep working. For current operator commands and
the one-time Prisma Next database adoption procedure, use [`prisma.md`](../../prisma.md).

## Fresh databases

Fresh databases replay the active baseline with `bun run db:migrate`. The baseline contains the
complete contract schema plus the PostgreSQL search extension and indexes, and advances the `db`
ref to the resulting contract hash. `bun run db:verify` must pass afterward.

## Why pg_trgm is `rawSql`, not `createIndex`

PSL can't express an operator-class index (`gin_trgm_ops`). The `createIndex` factory produces
standard B-tree indexes. For GIN trigram indexes, we use `rawSql` with the exact DDL:
`CREATE INDEX IF NOT EXISTS ... USING gin ("nameDe" gin_trgm_ops)`.

`createExtension('pg_trgm')` is a first-class operation and produces the correct `CREATE EXTENSION
IF NOT EXISTS` DDL.

## Why pg_trgm rides the baseline edge

The extension and indexes are required by the ingredient search but are not fully expressible in
the contract. Keeping their operations on the baseline edge makes fresh-database setup replayable
and ensures production receives them before ingredient seeding.

If the baseline is ever regenerated (e.g. after a contract change that warrants a new baseline),
re-add the `createExtension` + two `rawSql` blocks — the comment in `migration.ts` marks them.

## Existing Prisma Next databases

The application schema did not change during the Prisma 8 adoption, but the database marker format
did. Back up the database, run `bun run db:verify`, and then run the documented one-time
`bunx prisma db sign` procedure from `prisma.md`. Signing records Prisma 8's verified contract hash;
it is not a schema migration. Normal deploys can use `bun run db:migrate` afterward.

## migrate vs db update

- `db:update`: quick development path that diffs the contract against a live database and applies
  it directly. Never use it against shared or production databases.
- `migration:plan` + `db:migrate`: formal, reviewable path for changes that reach production.

`db:reset` (drop + recreate + migrate + seed) is the dev/agent path. Production runs the active
migration graph before the ingredient seed and application startup.
