# ADR 0001: Runtime Profiles

## Status

Accepted

## Context

The application must run in production, in everyday local development, and in isolated coding-agent worktrees without changing the logical data model or server-side access rules.

Agents need a fresh database per worktree without Docker coordination. Local human development prefers a real Postgres instance in Docker that behaves like production.

## Decision

Support three runtime profiles:


| Profile      | Database                             | Managed by                      |
| ------------ | ------------------------------------ | ------------------------------- |
| `production` | Hosted Postgres                      | Platform / ops                  |
| `dev`        | Postgres in Docker                   | Developer (outside the app)     |
| `agent`      | `prisma dev` (PGlite, wire protocol) **by default**; a **dedicated** per-worktree Docker Postgres when a feature needs Postgres capabilities PGlite lacks (separate from the `dev` instance) | `bun run db:agent` per worktree |


`DATABASE_URL` is the single switch the application uses. Prisma Next connects via the Postgres wire protocol in all profiles.

Classic Prisma CLI (`prisma dev` from `@prisma/dev`) is a **development-only** tool for agent mode. It is not used for application runtime data access.

## Hard Principles

- logical schema and owner-check behavior are identical across profiles
- agent mode defaults to zero-setup PGlite; it uses a dedicated per-worktree Docker Postgres only
  when a feature needs a Postgres capability PGlite lacks. Never write parity workarounds for PGlite
  gaps — feature correctness outranks zero-setup convenience.
- each git worktree runs its own isolated, uniquely named database (`prisma dev`, or a dedicated
  Docker Postgres distinct from the `dev` instance).
- a worktree's Docker Postgres is ephemeral: on teardown, stop the container **and** delete its
  volume (removing the container alone leaves the volume and its data); no orphaned containers,
  volumes, or ports outlive the worktree.

## Current Defaults

- `APP_ENV` documents the active profile (`production`, `dev`, `agent`)
- agent helper: `scripts/agent-db.ts` via `bun run db:agent` (Prisma Dev through `@prisma/dev`'s programmatic API since ADR 0013)
- dev Postgres: `docker-compose.yml` with `bun run db:docker`
- production: VPS via `vps-infra` pattern — `docker-compose.prod.yml`, tag-triggered GitHub Actions, `prisma db migrate` in the `migrate` one-shot (see ADR 0009, ADR 0013)
- migrate-first is the path for all profiles (`bun run db:reset` for dev/agent; `migrate` at deploy for production)

## Open Change Points

- exact Docker compose layout for `dev`
- agent Docker Postgres mechanism (unique naming, port allocation, teardown of container + volume) —
  designed when a feature first requires it; not built yet
- preview/staging profile naming if hosting adds a fourth environment

