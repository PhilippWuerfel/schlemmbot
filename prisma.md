# Prisma ORM 8 In This Repository

Operator reference for the data layer. Architectural rationale: [ADR 0013](docs/decisions/0013-prisma-orm-8.md). Agent skill (source of truth for the installed version): [`.agents/skills/prisma-8/SKILL.md`](.agents/skills/prisma-8/SKILL.md).

Prisma ORM 8 is a **release candidate**. Versions are pinned exactly in `package.json`; upgrade deliberately (see *Upgrading* below).

## Files

| File | Purpose |
| --- | --- |
| [`src/prisma/contract.prisma`](src/prisma/contract.prisma) | Data contract (PSL). Edit this, never the emitted artefacts |
| `src/prisma/contract.json`, `src/prisma/contract.d.ts` | Emitted artefacts — committed, imported at runtime |
| [`src/prisma/db.ts`](src/prisma/db.ts) | Runtime client (`db.orm.public.<Model>`, `db.sql.public.<table>`, `db.raw.sql`) |
| [`prisma.config.ts`](prisma.config.ts) | CLI configuration (contract path, `DATABASE_URL`, skill sync targets) |
| `migrations/app/` | Migration graph; `refs/db.json` is the committed `db` ref (chain origin) |
| `migrations/snapshots/` | Contract snapshots the planner reads — commit them |

Tables keep their pre-Prisma-8 physical names through `@@map` (`recipe`, `recipeShare`, …), so raw SQL, seeds and constraint names stay stable.

## Everyday Workflow

Bun only — translate any `npx`/`pnpm` in upstream docs or skills to `bunx`/`bun`.

```bash
bun run contract:emit                     # after every contract edit (vite dev re-emits automatically)
bun run migration:plan --name <slug>      # plan a migration from the committed db ref
bun run db:migrate                        # apply to your dev/agent DB and advance the db ref
bun run db:verify                         # marker + schema match the contract
```

Commit the contract source, emitted artefacts, the new `migrations/app/<timestamp>_<slug>/` directory, `migrations/snapshots/` and `migrations/app/refs/db.json` together.

Production and CI apply migrations with plain `bunx prisma db migrate` (no ref advancement). Never reset or drop a database to fix a migration problem; see the skill's `references/migrations.md`.

**Do not use `prisma db update` / `prisma db init`.** The `pg_trgm` extension and the two `gin_trgm_ops` indexes on `ingredient` (ADR 0008) cannot be declared in the contract yet, so `db update` would plan to drop them. `db migrate` leaves them alone; `bun run db:seed:ingredients` (re)creates them idempotently.

## Local Databases

- `agent` profile: `bun run db:agent` starts a persistent, per-worktree Prisma Dev (PGlite) server in the foreground and prints its `DATABASE_URL`. The Prisma 8 CLI's `prisma dev` now runs Prisma Composer apps, so the script uses `@prisma/dev`'s programmatic API instead. See [`docs/agent-workflows/worktrees.md`](docs/agent-workflows/worktrees.md).
- `dev` profile: `bun run db:docker` (PostgreSQL 17 in Docker).
- Fresh start: `bun run db:reset` (refuses production) migrates and seeds.

## Fresh Baseline

The Prisma Next migration history was replaced by a single Prisma 8 baseline (`migrations/app/*_baseline`). Existing Prisma Next databases are **not** adopted: the first Prisma 8 deployment needs an empty database. The old history remains in git (before the Prisma 8 migration commit).

## Upgrading

1. Read the skill's [`references/upgrade-app.md`](.agents/skills/prisma-8/references/upgrade-app.md) and the per-release notes under `upgrading/app/upgrades/`.
2. Bump `prisma`, `@prisma/orm-postgres` and the `@prisma/orm-toolchain` override together, then `bun install` (the `postinstall` hook re-syncs the skills into `.agents/skills/`).
3. `bun run contract:emit`, `bun run check`, `bun run test:db`.

The `@prisma/orm-toolchain` override exists because `prisma@8.0.0-rc.29` pins toolchain `rc.21` while the runtime is `rc.22`; the mismatch breaks `contract emit`. Drop the override once the CLI and runtime align.
