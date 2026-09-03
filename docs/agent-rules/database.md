# Database Rules

## Required Outcomes

- schema and data access reflect per-user ownership (records belong to the signed-in user)
- auth-related tables live in the same Prisma 8 contract as recipe data
- local and hosted environments use the same logical model

## Implementation Rules

- put Prisma 8 ORM queries in `src/lib/server/models/<model>.ts` (one file per contract model); routes and remote functions call those modules, not `db.orm` inline
- keep session and user data in the application database via the custom Better Auth adapter (ADR 0004)
- owned entities declare a `userId` plus a `User` `@relation` FK with `onDelete: Cascade` (ADR 0005); owner-scoped queries remain the security boundary — the FK does not replace them
- **documented exceptions:** the global `Ingredient` reference table (BLS 4.0) is owned by **no** user, and its `searchForTerm`/`searchIngredients` read is session-gated but **not** owner-scoped (ADR 0008). `RecipeShare` is transitively owned through `Recipe`; its UUID token is only readable through the minimized public-share accessor, while creation/revocation first prove recipe ownership (ADR 0012). New entities are user-owned unless an ADR says otherwise. Ingredient `pg_trgm` search uses a raw `pg.Pool` (`src/lib/server/raw-db.ts`) — the documented raw-SQL escape hatch — confined to `models/ingredient.ts`.
- do not create local-only logic that changes owner-check behavior
- if a schema change alters a documented contract, update the relevant docs or ADR
- run `bun run contract:emit` when the contract source changes
- commit the regenerated `src/prisma/contract.json` and `src/prisma/contract.d.ts` with the contract source
- use `prisma.config.ts` as the CLI configuration; application runtime wiring stays in `src/prisma/db.ts` with `@prisma/orm-postgres/runtime`
- use namespace-qualified `db.orm.public.<Model>` queries and load `.agents/skills/prisma-8` before changing contracts, queries, runtime wiring, or migrations
- author shared/production schema changes with `bun run migration:plan`, review the generated migration package and snapshots, then apply with `bun run db:migrate`; `bun run db:update` is only for disposable solo databases and does not replace a committed migration
- fresh databases use the committed Prisma 8 baseline and `bun run db:migrate`; never run `db:init` as an alternative deployment path
- before the first Prisma 8 deploy to a database previously managed by Prisma Next, back it up and follow the one-time verify/sign procedure in [`prisma.md`](../../prisma.md). Never sign an unexplained drift or repeat signing during normal deploys.

## Done Criteria

- new entities declare clear ownership tied to the authenticated user
- owner checks work the same against Docker Postgres, managed Postgres, and the Prisma Dev database
- migrations or schema changes remain aligned with documented domain concepts
