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
| ``agent`     | `prisma dev` (PGlite, wire protocol) | `bun run db:agent` per worktree |


`DATABASE_URL` is the single switch the application uses. Prisma Next connects via the Postgres wire protocol in all profiles.

Classic Prisma CLI (`prisma dev` from `@prisma/dev`) is a **development-only** tool for agent mode. It is not used for application runtime data access.

## Hard Principles

- logical schema and owner-check behavior are identical across profiles
- agent mode must not require Docker or external SaaS for core development
- each git worktree may run its own `prisma dev` instance with a unique name

## Current Defaults

- `APP_ENV` documents the active profile (`production`, `dev`, `agent`)
- agent helper: `scripts/agent-db.mjs` via `bun run db:agent`
- dev Postgres: documented expectation; optional `docker-compose.yml` may be added later

## Open Change Points

- exact Docker compose layout for `dev`
- preview/staging profile naming if hosting adds a fourth environment

