# Database Rules

## Required Outcomes

- schema and data access reflect per-user ownership (records belong to the signed-in user)
- auth-related tables live in the same Prisma ORM 8 contract as recipe data
- local and hosted environments use the same logical model

## Implementation Rules

- put Prisma ORM queries in `src/lib/server/models/<model>.ts` (one file per contract model); routes and remote functions call those modules, not `db.orm` inline
- keep session and user data in the application database via the custom Better Auth adapter (ADR 0004)
- owned entities declare a `userId` plus a `User` `@relation` FK with `onDelete: Cascade` (ADR 0005); owner-scoped queries remain the security boundary — the FK does not replace them
- **documented exceptions:** the global `Ingredient` reference table (BLS 4.0) is owned by **no** user, and its `searchForTerm`/`searchIngredients` read is session-gated but **not** owner-scoped (ADR 0008). `RecipeShare` is transitively owned through `Recipe`; its UUID token is only readable through the minimized public-share accessor, while creation/revocation first prove recipe ownership (ADR 0012). New entities are user-owned unless an ADR says otherwise. Ingredient `pg_trgm` search uses a raw `pg.Pool` (`src/lib/server/raw-db.ts`) — the documented raw-SQL escape hatch — confined to `models/ingredient.ts`.
- do not create local-only logic that changes owner-check behavior
- if a schema change alters a documented contract, update the relevant docs or ADR
- run `bun run contract:emit` when the contract source changes, then `bun run migration:plan --name <slug>` and `bun run db:migrate`; do not use `prisma db update` (it would drop the trigram indexes — see [`prisma.md`](../../prisma.md))

## Done Criteria

- new entities declare clear ownership tied to the authenticated user
- owner checks work the same against Docker Postgres, managed Postgres, and Prisma Dev
- migrations or schema changes remain aligned with documented domain concepts
