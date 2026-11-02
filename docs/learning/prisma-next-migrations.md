# Prisma 8 Migrations And Deploy

The filename remains for older learning links. Current commands live in [`prisma.md`](../../prisma.md).

This pre-production cutover starts with a new empty database. No old data or Prisma Next marker is adopted. Old migration packages remain archived for traceability, outside the active graph. Do not point the new baseline at an old database or sign drift away.

Fresh setup replays `bun run db:migrate` before seeds. The baseline includes the complete schema plus `pg_trgm` and two GIN indexes. These operator-class indexes are custom `rawSql` operations because PSL cannot express them. The extension is created with `this.createExtension({ schema: 'public', extension: 'pg_trgm' })`. Preserve these additions if deliberately regenerating an undeployed baseline, then self-emit its `migration.ts` with Bun.

The ingredient seed also provisions search infrastructure idempotently. Schema changes intended for others use `migration:plan` and `db:migrate`; `db:update` is only for development iteration without migration history. Never reset/drop a database to solve a marker or migration problem.
