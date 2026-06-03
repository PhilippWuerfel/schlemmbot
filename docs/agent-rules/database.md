# Database Rules

## Required Outcomes

- schema and data access reflect per-user ownership (records belong to the signed-in user)
- auth-related tables live in the same Prisma Next contract as recipe data
- local and hosted environments use the same logical model

## Implementation Rules

- put Prisma Next ORM queries in `src/lib/server/models/<model>.ts` (one file per contract model); routes and remote functions call those modules, not `db.orm` inline
- keep session and user data in the application database via the custom Better Auth adapter (ADR 0004)
- prefer explicit `userId` (or equivalent) on owned entities
- do not create local-only logic that changes owner-check behavior
- if a schema change alters a documented contract, update the relevant docs or ADR
- run `bun run contract:emit` when the contract source changes

## Done Criteria

- new entities declare clear ownership tied to the authenticated user
- owner checks work the same against Docker Postgres, managed Postgres, and `prisma dev`
- migrations or schema changes remain aligned with documented domain concepts
