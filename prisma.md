# Prisma ORM 8 Operator Guide

This project uses Prisma ORM 8 with PostgreSQL. Prisma 8 is currently a release candidate, explicitly accepted for this pre-production project.

- CLI: `prisma` **8.0.0-rc.29**
- ORM/runtime/toolchain: **8.0.0-rc.22**, exact-pinned together
- The toolchain override is required because CLI rc.29 still depends on rc.21. Do not remove it until the CLI ships the matching ORM version; mixed copies break contract emission.

Use Bun only. Load the installed [Prisma 8 skill](.agents/skills/prisma-8/SKILL.md) and its matching reference before changes. `bun install` syncs skills; `bunx prisma skills sync` refreshes them explicitly. Legacy Prisma Next skills/configuration are retired.

## Fresh setup — no old data adoption

The owner approved a clean start: no existing Prisma Next data, marker or migration graph is imported. Use a **new, empty database**, not an old database URL. Leave old databases/volumes untouched; deleting them requires separate approval. This change does not deploy or reset anything.

```bash
bun install --frozen-lockfile
bun run db:agent                # copy its URL into .env; set APP_ENV=agent
bun run db:migrate              # replay the committed baseline
bun run db:verify
bun run db:seed:ingredients
bun run db:seed                 # dev/agent demo account and recipes
bun run dev
```

For Docker Postgres, configure `.envs/.postgres.dev` from its example, run `bun run db:docker`, and set `APP_ENV=dev` with the matching URL. The same contract, migrations and owner checks apply to every profile.

Do not use `db sign` to adopt an old marker or conceal drift. No best-effort conversion is needed for this task. If existing data later matters, plan that separately. The [old migration graph](docs/archive/prisma-next-migrations/) is historical, not executable input.

## Contract, runtime and build

[`prisma.config.ts`](prisma.config.ts) loads `.env` and selects [`src/prisma/contract.prisma`](src/prisma/contract.prisma). Commit its emitted `contract.json` and `contract.d.ts`; never edit them manually. Models explicitly map their storage tables. Timestamp strings remain strings in domain code; the Better Auth adapter translates its timestamp values to/from JavaScript Dates.

[`src/prisma/db.ts`](src/prisma/db.ts) validates JSON with `contractFromJson<Contract>()`, then calls `postgres({ contract, url })`. Database access stays server-side in model modules, normally through `db.orm.public.<Model>`. The custom Better Auth adapter remains necessary: the built-in adapter expects the older generated Prisma Client API.

The official Vite plugin is published under `@prisma/orm-toolchain/vite-plugin-contract-emit` and emits during development. `bun run build` explicitly emits first. No generated Prisma Client or `prisma generate` is involved.

The existing production email guard runs during build analysis too. For a local build without configured SMTP, use `SMTP_HOST=localhost bun run build` (build-only placeholder, as in the Dockerfile; no mail is sent). Real production runtime still needs its SMTP settings. Container deployments also need `ORIGIN` matching their public URL for SvelteKit form POSTs; see `.envs/.app.prod.example`.

## Schema changes

1. Edit `src/prisma/contract.prisma`.
2. `bun run contract:emit`.
3. `bun run migration:plan --name <name>` (starts from the checked-in `db` ref).
4. Review the migration package and snapshots; fill any placeholders. After editing `migration.ts`, self-emit with `bun <migration-directory>/migration.ts`.
5. `bun run migration:show`, then `bun run db:migrate` on an isolated database. The script advances the development `db` ref.
6. Run relevant tests and commit contract artifacts, migration packages, snapshots and ref together when a commit is requested.

`bun run db:update` is optional for development iteration, not deployment; it writes no replayable migration. Use committed migrations for shared changes. Deployments use `bunx prisma db migrate` without advancing repository refs.

The baseline includes `pg_trgm` and two GIN indexes through custom migration operations. Preserve those operations if deliberately regenerating an undeployed baseline; emitting/planning from PSL alone cannot recreate operator-class indexes. Ingredient seeding also provisions them idempotently.

## Commands

| Command | Purpose |
| --- | --- |
| `bun run db:agent` | Start/reuse isolated programmatic Prisma Dev |
| `bun run db:agent --stop` | Stop that branch's database helper |
| `bun run contract:emit` | Emit contract artifacts |
| `bun run migration:plan --name <name>` | Plan a change |
| `bun run migration:status` | Inspect database migration state |
| `bun run migration:show` | Preview pending migrations |
| `bun run db:migrate` | Apply migrations and advance development ref |
| `bun run db:verify` | Verify schema and marker |
| `bun run test:db` | Run DB integration tests; refuses a missing URL |

See the [implementation and verification record](docs/plans/2026-11-02-prisma-8-clean-start.md).
