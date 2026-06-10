# Prisma Next Migrations and Deploy

## Dev → ship baseline: the two-bundle emission

When `migration plan` runs against an empty migration graph with a non-null `db` ref (typical after
`db update` cycles), the planner emits **two** bundles: a baseline (`null → from-hash`) and a delta
(`from-hash → current`). Both land in one invocation. This closes the dev → ship trap where a
single-bundle plan referenced a hash that wasn't yet a graph node.

In our case, the `db` ref already pointed at the current contract hash (from `db init`), so the
planner emitted one baseline (`null → hash`) with all 37 contract operations.

## Why pg_trgm is `rawSql`, not `createIndex`

PSL can't express an operator-class index (`gin_trgm_ops`). The `createIndex` factory produces
standard B-tree indexes. For GIN trigram indexes, we use `rawSql` with the exact DDL:
`CREATE INDEX IF NOT EXISTS ... USING gin ("nameDe" gin_trgm_ops)`.

`createExtension('pg_trgm')` is a first-class factory — it produces the correct `CREATE EXTENSION
IF NOT EXISTS` DDL.

## Why pg_trgm rides the baseline edge

A standalone migration with `from == to` (same contract hash, no schema change) is rejected by
Prisma Next 0.13 with `PN-MIG-5002` ("true no-op self-edge") — unless it contains a
`dataTransform`. Since pg_trgm is pure DDL (no data transform), it can't be a standalone migration.
The `null → contract` baseline edge is a valid non-noop edge, so the pg_trgm ops ride there.

If the baseline is ever regenerated (e.g. after a contract change that warrants a new baseline),
re-add the `createExtension` + two `rawSql` blocks — the comment in `migration.ts` marks them.

## migrate vs db update

- `db update`: quick path, diffs contract against live DB, applies directly. No migration files.
  Dev-only — never against shared/production databases.
- `migration plan` + `migrate`: formal path, writes replayable migration packages. Required for
  anything reaching production. Content-hashed, reviewable.

`db:reset` (drop + recreate + migrate + seed) is the dev/agent path. Production runs `migrate`
at deploy via the post-deploy script.
