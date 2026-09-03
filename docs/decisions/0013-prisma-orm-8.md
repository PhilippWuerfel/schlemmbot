# ADR 0013: Adopt Prisma ORM 8

## Status

Accepted (2026-09-03). Supersedes [`0003-prisma-next-orm.md`](./0003-prisma-next-orm.md).

## Context

The application used Prisma Next 0.14 for its contract, generated types, ORM runtime, and migration graph. Prisma ORM 8 continues the contract-first model under the `prisma` CLI and `@prisma/orm-postgres` packages, with a changed configuration/runtime package surface and a migration marker incompatible with the Prisma Next-managed databases.

The migration must preserve the logical schema, server-only data boundary, owner checks, and three runtime profiles. It must also keep parallel worktree databases available without external SaaS dependencies.

## Decision

Adopt Prisma ORM 8 using the exact, explicitly approved release-candidate versions `prisma` 8.0.0-rc.12 and `@prisma/orm-postgres` 8.0.0-rc.8. Keep them exact-pinned while on RCs; upgrades are deliberate changes validated against the synced version-specific skill.

Use [`prisma.config.ts`](../../prisma.config.ts) as the CLI configuration. The source remains `src/prisma/contract.prisma`; `bun run contract:emit` emits `src/prisma/contract.json` and `src/prisma/contract.d.ts`, and both generated artifacts are committed. Runtime access uses `@prisma/orm-postgres/runtime` in `src/prisma/db.ts`, with namespace-qualified `db.orm.public.<Model>` queries behind server model modules.

The official synced skills are `.agents/skills/prisma-8` and `.agents/skills/prisma-composer`. The former is authoritative version-specific Prisma 8 guidance; Composer guidance applies only when working on Composer. Repository-local security, architecture, and Bun-only rules continue to take precedence. Never use npm, npx, pnpm, or yarn commands.

Agent databases remain one-per-worktree and PGlite-backed, but `scripts/agent-db.mjs` now consumes `@prisma/dev` programmatically for discovery and startup. The application itself still connects only through `DATABASE_URL`.

Replace the active Prisma Next graph with a new Prisma 8 baseline under `migrations/app/`. Fresh databases run `bun run db:migrate` to replay that baseline. The old graph is retained unchanged for history under `docs/archive/prisma-next-migrations/` and is not an executable Prisma 8 migration source.

For each existing Prisma Next-managed database, use this one-time adoption procedure before normal Prisma 8 deploys:

1. Back up the database and confirm the target `DATABASE_URL`.
2. Emit the current contract with `bun run contract:emit`.
3. Run `bun run db:verify`. The initial old-marker mismatch is expected; a structural schema mismatch is a blocker.
4. Run `bunx prisma db sign`. Signing first verifies the live schema against the emitted contract, then updates the marker; it cannot legitimize a structurally mismatched schema.
5. Require `bun run db:verify` to pass.
6. Continue with the normal `bun run db:migrate` deployment path.

Signing is never part of routine deploys and must not be used to hide drift. Fresh databases do not sign; they replay the baseline.

Better Auth continues to use the custom adapter in `src/lib/server/auth/adapter.ts`. Better Auth's built-in Prisma adapter targets the legacy generated Prisma Client API, which is incompatible with the Prisma 8 contract runtime's `db.orm` surface. The custom adapter is therefore an integration requirement, not a temporary Prisma Next workaround.

## Consequences

- The contract-first authoring model and generated artifacts remain, but package names, configuration, runtime imports, and query behavior follow Prisma ORM 8.
- Shared and production changes require `bun run migration:plan`, review of the generated package/snapshots, and `bun run db:migrate`; `db:update` remains disposable-local iteration only.
- Production's pre-app migration one-shot runs the Prisma 8 CLI. A failed verify or migration prevents application startup.
- Existing environments require an operator-recorded one-time marker adoption after backup; new environments do not.
- RC API changes remain possible. Exact pins and synced skills constrain that risk until stable releases are adopted deliberately.

## Related

- ADR 0001 (runtime profiles and programmatic agent databases)
- ADR 0004 (custom Better Auth adapter rationale)
- ADR 0009 (migration-at-deploy)
- [`prisma.md`](../../prisma.md) (operator workflow)
- [`docs/agent-rules/database.md`](../agent-rules/database.md)
