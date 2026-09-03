# Testing Rules

## Required Outcomes

- features are testable in agent mode without production infrastructure
- session and owner behavior is verified for success and failure cases
- database adapters can be exercised against a programmatically started Prisma Dev database or test Postgres

## Test layers

| Layer | Command | When to run |
|-------|---------|-------------|
| Unit / module | `bun test <pattern>` | Logic in `src/lib/**`, pure functions, remote-function handlers |
| DB integration | `bun run test:db` | Prisma 8 contract, migrations, `db.ts`, schema-sensitive changes; requires valid `DATABASE_URL` |
| Type-check | `bun run check` | Any TS/Svelte change |
| E2E | *(not yet configured)* | Defer until Playwright is added — see [`../agent-workflows/deferred-rules.md`](../agent-workflows/deferred-rules.md) |

## Running tests

- **Only run tests relevant to your change.** Use `bun test <pattern>` to filter by file or name.
- `bun run test:db` validates `DATABASE_URL` before starting and must fail rather than report success
  by skipping every DB-gated suite. Ordinary focused `bun test` runs may still skip DB suites when
  no database is configured.
- Examples:
  - `bun test recipe` — focused recipe model tests
  - `bun test auth` — auth-related unit tests (when present)
- Do not run the full suite on every small change unless asked or before a release.

## Implementation Rules

- prefer tests that prove server-side session enforcement
- include at least one unauthenticated scenario for protected features
- ensure agent mode remains first-class (Prisma Dev URL from `bun run db:agent`, documented env)
- when a feature depends on the database, test domain behavior without assuming a specific hosting vendor

## Pre-land order

When preparing a change for review or merge, run checks in this order (see [`git-workflow.md`](./git-workflow.md)):

1. `bun run check`
2. `bun test <pattern>` for affected tests
3. `bun run test:db` when DB/contract code changed
4. `bun run docs:check` when docs or agent entrypoints changed

## Done Criteria

- the feature works in agent mode on its primary development path
- auth tests cover authenticated and unauthenticated scenarios for protected features
- new behavior does not require undocumented setup or hidden environment assumptions
