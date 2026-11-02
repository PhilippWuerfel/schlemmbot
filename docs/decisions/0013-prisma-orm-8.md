# ADR 0013: Adopt Prisma ORM 8

## Status

Accepted; updated 2026-11-02 for the owner-approved clean start. Supersedes [ADR 0003](0003-prisma-next-orm.md) and the existing-database adoption proposal in the earlier migration branch.

## Context

The project is not in production. Preserving Prisma Next data is not required. A production backup/restore/marker-adoption cutover would add unnecessary complexity. Prisma ORM 8 continues the contract-first API under new packages, with changing RC APIs; old Prisma Next skills are not reliable implementation guidance.

## Decision

- Adopt the current Prisma ORM 8 RC: CLI `8.0.0-rc.29`, Postgres/runtime/SQL family/toolchain `8.0.0-rc.22`, exact-pinned. Override the CLI's older rc.21 toolchain to rc.22 so one ORM version is loaded. Validate upgrades against the package-shipped skills.
- Start with a new empty database and a single committed baseline. Do not copy existing data, sign old markers, or run the archived Prisma Next graph. Leave old databases and volumes untouched pending separate cleanup approval. The old graph remains under `docs/archive/prisma-next-migrations/` for traceability.
- Keep the logical models, server-only boundary, owner filters, FK cascades and all runtime profiles. Explicitly map table names to the existing lower-camel names used by SQL and seeds. Drop only two redundant indexes already covered by unique constraints.
- Keep PSL in `src/prisma/contract.prisma`, root `prisma.config.ts`, emitted JSON/types and `contractFromJson<Contract>()` runtime wiring. Use the official Vite plugin from the toolchain's published subpath for dev emission and explicit emission before builds.
- Keep the custom Better Auth adapter. Better Auth's built-in Prisma adapter targets the older generated Client API, not ORM 8's `db.orm`. Retain Date/string conversion at this boundary, atomic verification consumption, bulk-write semantics and auth/owner tests.
- Sync `.agents/skills/prisma-8/` from the installed runtime with `prisma skills sync`, also on install. Remove obsolete Prisma Next skills, config and update commands; preserve shared Bun, security and multi-agent rules.
- Keep agent databases PGlite-backed and per branch/worktree, using the programmatic `@prisma/dev` API because the v8 CLI no longer supplies the old Prisma Dev lifecycle commands. App queries still depend only on `DATABASE_URL`.
- Include `pg_trgm` and both GIN indexes in the baseline's custom operations. The idempotent ingredient seed remains a fallback.

## Consequences

Fresh setup is migrate → verify → seed → run; no backup/adoption workflow blocks development. Future shared changes use reviewed incremental migrations. Deployment applies migrations without changing repository refs and must target a fresh database for the first v8 release. No deployment or old-resource deletion is authorized by this decision.

Prisma 8 remains an RC; exact pins, synced skills, fresh-DB tests and the explicit toolchain override are necessary compatibility controls. PostgreSQL 17 remains supported; a PostgreSQL major upgrade is independent and not bundled into this task.

## Related

- [Operator guide](../../prisma.md)
- [Clean-start implementation record](../plans/2026-11-02-prisma-8-clean-start.md)
- ADRs [0001](0001-runtime-profiles.md), [0004](0004-better-auth-authentication.md), [0008](0008-ingredient-reference-data.md), [0009](0009-vps-deployment.md)
