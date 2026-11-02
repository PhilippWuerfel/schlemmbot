# ADR 0003: Prisma Next as the ORM and Data-Contract Layer

## Status

Superseded by [ADR 0013](./0013-prisma-orm-8.md) (Prisma ORM 8). Kept for traceability.

## Context

The application needs a typed data-access layer that works identically across hosted Postgres, Docker Postgres in `dev`, and the `agent` profile (`prisma dev` endpoint), with the schema as an explicit, versioned contract.

Agent skills under `.agents/skills/prisma-next-*` assume the Prisma Next workflow (contract emit, migrations, queries, runtime wiring).

## Decision

Use Prisma Next as the sole ORM and data-contract layer for application data.

The data contract is authored and emitted via Prisma Next (`bun run contract:emit`). Data access goes through the Prisma Next runtime in `prisma/db.ts` (or `src/prisma/db.ts` once the app scaffold exists).

Classic Prisma (`prisma` CLI and `@prisma/dev`) is retained as a **development-only** dependency used to run `prisma dev` in agent mode (`bun run db:agent`). It is not used for application schema authoring or runtime data access, and must not appear in production `dependencies`.

## Hard Principles

- the schema is an explicit, emitted data contract, not implicit query strings
- the same logical data-access model works across all Postgres-backed profiles
- data access stays behind server-side domain services; the browser never queries directly
- classic Prisma is dev-only tooling; never a runtime dependency
- ORM choice changes require updating this ADR and synced docs

## Current Defaults

- Prisma Next over Postgres in production and dev
- Prisma Next over the `prisma dev` URL in agent mode
- contract emitted via `bun run contract:emit` (also run on `postinstall` when the app exists)
- `prisma-next` CLI runs `migrate` at deploy inside the prod image (ADR 0009); classic `prisma` remains dev-only

## Open Change Points

- migration and contract workflows refined as the recipe schema grows
- Better Auth adapter tables live in the same contract (see ADR 0004)
