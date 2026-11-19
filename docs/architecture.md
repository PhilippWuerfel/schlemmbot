# Architecture

## Summary

This application is a personal cooking companion aligned with the planetary health diet.
Core features must run in agent mode without depending on external SaaS services for database or auth during normal agent development.

Operational guidance for contributors lives in `AGENTS.md` and `docs/agent-rules/`. ADR-level architectural decisions live in `docs/decisions/`.

## Architectural Direction

Current default stack direction:

- SvelteKit for the application framework
- Prisma ORM 8 as the ORM and data-contract layer (ADR 0013)
- Postgres for production and local `dev` (Docker, managed separately)
- Prisma Dev (PGlite-backed, Postgres wire protocol) for `agent` mode and per-worktree isolation
- Better Auth (`better-auth`) for authentication — email+password and passkeys (via the `passkey` plugin)
- shadcn-svelte for UI primitives
- Bun for package management and scripts

Hard requirements:

- server-side enforcement of protected access
- browser never queries the database directly
- same logical data model across runtime profiles
- agent mode first-class for coding agents and git worktrees

## System Boundaries

High-level architecture:

```txt
Browser
  -> SvelteKit server (loaders, actions, remote functions, +server.ts)
  -> Better Auth session
  -> domain services
  -> Prisma ORM 8
  -> Postgres (production / dev) or Prisma Dev endpoint (agent)
```

Protected data access flow:

```txt
Browser
  -> server-side route, action, remote function, or endpoint
  -> session resolution (Better Auth: auth.api.getSession({ headers }))
  -> owner check (authenticated user owns the record)
  -> domain service
  -> Prisma ORM 8
```

Anonymous sharing is a separate, deliberately narrow read path:

```txt
Browser -> /s/[token] -> getSharedRecipe(token) -> RecipeShare -> Recipe
```

It returns only minimized recipe display content. The private recipe loader, conversations, and
owner-only accessors are never used by this route. An authenticated visitor can explicitly import
the share into a new owned `Recipe`; that copy follows the normal protected flow above.

The browser must never access the database directly.

## Server Code Layout

Server-only modules under `src/lib/server/`:

```txt
src/lib/server/
  db.ts              # re-export Prisma ORM 8 client (src/prisma/db.ts)
  raw-db.ts          # raw pg.Pool escape hatch — pg_trgm SQL only (ADR 0008)
  models/            # per-contract-model data access (ORM queries, owner filters)
    recipe.ts
    inventory.ts
    userPreferences.ts
    ingredient.ts    # global reference data — searchForTerm (pg_trgm); NOT owner-scoped (ADR 0008)
    recipeShare.ts   # unlisted anonymous read grant + explicit private import (ADR 0012)
  auth/              # Better Auth wiring (instance, adapter, passkey plugin) — see ADR 0004
src/lib/remote-functions/   # typed client↔server CRUD (query/command) — see ADR 0005
  inventory.remote.ts
  preferences.remote.ts
  ingredient.remote.ts      # searchIngredients — session-gated, global (no owner check)
tools/               # NON-RUNTIME dev/ETL tooling (Python); commits artifacts the app reads
  ingredients-ingest/ # BLS 4.0 xlsx + custom entries → committed bilingual ingredient seed JSON (ADR 0008)
```

- **Routes, actions, and remote functions** resolve the session, then call `models/*` — not `db.orm` directly in route files.
- **`models/<name>.ts`** maps to a Prisma ORM 8 contract model (e.g. `Recipe` → `models/recipe.ts`). Keep list/get/create/update/delete and owner-scoped filters here.
- **Remote functions** (`src/lib/remote-functions/*.remote.ts`) are thin: validate input (shared Zod schema) → resolve session → call `models/*`. Owner scoping stays in the model. Used for submit-and-stay CRUD (inventory, preferences); auth stays on form actions.
- **Shared DTOs** for loaders and UI live in `src/lib/<feature>/types.ts` (e.g. `src/lib/recipes/types.ts`), not in model modules, so `.svelte` files never import server code.
- **Reference data is the one exception to owner scoping.** The global `Ingredient` table (BLS 4.0) is owned by no user; `searchIngredients` is session-gated but **not** owner-scoped. Its fuzzy search uses `pg_trgm` via a raw `pg.Pool` (`raw-db.ts`, shared with the lightweight seed image) — confined to `models/ingredient.ts`. See ADR 0008. The non-runtime ETL that produces its seed lives in `tools/` (never imported by the app).

## Authentication And Sessions

Authentication uses Better Auth in server code. `user`, `session`, `account`, `verification`, and `passkey` records persist through a **custom Better Auth adapter** implemented with Prisma ORM 8 queries (see ADR 0004).

There is no separate `AuthPort` abstraction: keep Better Auth usage in `src/lib/server/auth/` (or equivalent) and out of client bundles. Server code resolves sessions via `auth.api.getSession({ headers })` before any protected operation.

Client-side session display (signed-in nav, etc.) is UI-only and must not gate protected reads or writes.

## Localization

The app switches wholesale between English and German. All copy lives in a **typed message
catalog** (`src/lib/i18n/messages.ts`, `satisfies Record<Locale, Record<MessageKey, string>>`) — a
missing translation is a compile error, not a runtime miss. No i18n library, no locale-prefixed
URLs. The active locale is resolved **once per request** in `hooks.server.ts` (a valid `locale`
cookie wins, else `Accept-Language`) with **no DB query**, stored on `event.locals.locale`, and
injected into `<html lang>`. The **cookie is authoritative for SSR**; the **DB**
(`UserPreferences.language`) is the durable, cross-device record; the User-tab toggle and login
are the two cookie ⇄ DB reconciliation points. Components translate via `useI18n()`'s `t()`
(registered in Svelte **context**, never a module global, to stay SSR-safe under concurrency);
server code uses `translate(locale, key)`. AI output follows the same locale. See ADR 0007.

## Runtime Profiles

### Production

- managed Postgres
- Better Auth with production secrets and passkey relying party configuration

### Dev

- local Postgres in Docker (container lifecycle managed outside this app)
- Better Auth with dev-friendly settings
- `DATABASE_URL` points at the Docker instance

### Agent

- Prisma Dev per worktree (unique name / ports via `bun run db:agent`)
- PGlite under the hood; standard Postgres wire protocol for `DATABASE_URL`
- Better Auth dev session documented in `AGENTS.md`
- no external SaaS required for core feature work

## Non-Negotiable Invariants

- Protected reads and writes are enforced on the server after session resolution.
- Client-side session checks affect UI only, not security outcomes.
- Domain logic does not open database connections from the browser.
- Authorization evaluation (owner checks) behaves the same across runtime profiles.
- Only connection targets and who manages the Postgres server vary by profile.

## Related Docs

- [Agent Guide](../AGENTS.md)
- [Agent Rules](./agent-rules/)
- [Decisions (ADRs)](./decisions/)
- [Product tech stack](./product/tech-stack.md)
- [Worktrees workflow](./agent-workflows/worktrees.md)
