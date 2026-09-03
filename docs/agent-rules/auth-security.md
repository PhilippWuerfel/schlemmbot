# Auth And Security Rules

## Required Outcomes

- every protected action requires an authenticated session on the server
- every protected read checks session (and owner, when applicable) before data is returned
- client-side session UI affects presentation only
- anonymous recipe reads are limited to the token-based `getSharedRecipe` grant (ADR 0012); imports
  and share management still require a server session and owner checks where applicable

## Implementation Rules

- do not trust browser state for access decisions
- do not implement protection only in components
- use Better Auth server APIs (`auth.api.getSession({ headers })`, helpers in `src/lib/server/auth/`) in loaders, actions, remote functions, and endpoints
- persist auth tables through the custom Prisma 8 ORM adapter (ADR 0004), not ad hoc queries from client code

## Done Criteria

- server enforcement exists for the feature's protected actions
- tests cover authenticated and unauthenticated paths (and wrong-owner if multi-record edge cases exist)
- no protected behavior depends solely on frontend conditionals

## Account deletion

GDPR account deletion runs through Better Auth's `deleteUser` (enabled in `src/lib/server/auth/index.ts`), not a hand-rolled `User.delete()`. The `deleteAccount` form action on `/user` re-verifies the user's password via `auth.api.deleteUser({ body: { password }, headers })` and redirects to `/login?deleted=1`; app data is erased by the `User` FK cascade (ADR 0005), so there is no `beforeDelete` hook. The action re-checks `locals.user` itself (the `(app)` layout guard runs on loads, not actions). Tests live in `src/lib/server/auth/delete-user.test.ts` (real cascade + password-verified deletion) and `src/routes/(app)/user/page.server.test.ts` (action control flow: unauth → 401, bad/wrong password → 400, success → redirect).

## Custom adapter

Better Auth persists through `src/lib/server/auth/adapter.ts` (custom Prisma 8 adapter, ADR 0004). Better Auth's built-in Prisma adapter expects the legacy generated Prisma Client API and is incompatible with the Prisma 8 contract runtime, so this is the single place that maps Better Auth's where/select/sort surface onto `db.orm`. Changes there must keep `src/lib/server/auth/adapter.test.ts` green; it exercises real sign-up, sign-in, and `getSession` paths against a live DB. Collection-level counts use `.aggregate((agg) => ({ n: agg.count() }))`; bulk paths use `updateAndCount`/`deleteAndCount`, while single-row `update()`/`delete()` touch only the first match.

For scripts (seeds, one-offs), build a standalone `betterAuth({ database: prismaAdapter })`: `src/lib/server/auth/index.ts` imports `$app/server` and only resolves under Vite, so it can't load under plain `bun`.
