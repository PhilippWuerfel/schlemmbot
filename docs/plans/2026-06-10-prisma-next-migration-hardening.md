# Prisma Next & migrations — problem brief (for a future hardening iteration)

**Status:** ✅ Planned — superseded by the execution plan
[`2026-06-10-migration-hardening-and-vps-deploy.md`](./2026-06-10-migration-hardening-and-vps-deploy.md)
(2026-06-10). This brief is retained for traceability: it captures what we hit, why, and what the
fix had to address. The plan decided scope — VPS deploy + pg_trgm-in-migration + migrate-first.

**Date:** 2026-06-10

**Scope:** the Prisma Next migration/contract workflow and the rough edges we've accumulated.
**Out of scope:** switching ORMs — already evaluated and decided against (stay on Prisma Next; see
ADR 0003 and the revisit-triggers note). This brief is about *hardening the workflow we chose*.

---

## TL;DR — the core problem

We have shipped real schema (recipes, inventory, preferences, auth, the ingredient reference table)
using **only the `db update` quick path** against local dev databases. We have **never authored a
migration package** (`migrations/app/` contains only the `db` ref, no migration dirs). That is fine
for solo local iteration, but **there is no reviewable, replayable, content-hashed migration history
— which the formal path requires before any shared/staging/production deploy.** On top of that, a
few Prisma-Next-specific sharp edges have cost us real debugging time. This brief inventories both.

> Django mental model: today we've been running the equivalent of `manage.py migrate --run-syncdb`
> against a throwaway dev DB and never committing any migration files. The moment we need a second
> environment (or a teammate/agent on a shared DB), we need the equivalent of committed, ordered
> migration files and `migrate` — which in Prisma Next is `migration plan` + `migrate`.

---

## Current state (grounded)

- **Versions:** `prisma-next` + `@prisma-next/postgres` **0.13.0** (0.x beta); classic `prisma` 7.8 +
  `@prisma/dev` 0.24 retained **dev-only** for `prisma dev` in agent mode (ADR 0003).
- **Runtime wiring:** `src/prisma/db.ts` uses the **`url:` form** — Prisma Next builds and owns its
  pool. The raw-SQL escape hatch is a **separate `pg.Pool`** in `src/lib/server/raw-db.ts` (two
  pools, deliberately — see error #1).
- **Migration history:** **none authored.** `migrations/app/` has only `refs/` (`db.json` +
  `db.contract.json` paired snapshot). Schema reached the DB exclusively via `bun run db:update`.
- **Scripts present:** `contract:emit`, `db:init`, `db:update`, `db:agent`, `db:seed`,
  `db:seed:ingredients`. **Absent:** any `migration plan` / `migrate` / `db verify` script.
- **pg_trgm provisioning:** `CREATE EXTENSION IF NOT EXISTS pg_trgm` + the two GIN trigram indexes
  are run **idempotently from seed code** (`src/lib/server/models/ingredient.ts` ensure-infra,
  invoked by `scripts/seed-ingredients.mjs`) — **not** from a migration and **not** declared in the
  contract. They are invisible to the contract/marker. (See the dedicated section below.)

---

## Errors we hit

| # | Symptom | Cause | Current resolution | Residual risk |
|---|---------|-------|--------------------|---------------|
| 1 | `CliStructuredError: Database error while reading contract marker` on **every** query (e.g. POST /login → 500), node/Vite only | Shared one `pg.Pool` with Prisma Next via the `pg:`/`binding` option; broke the runtime's marker read under Vite SSR + node; also tripped a 0.13 `instanceof Pool` check | Reverted to `url:` form; raw SQL uses a **separate** pool (`raw-db.ts`). Commit `25bdff7`. | Two pools = two connection budgets to size. The binding option remains a trap if someone "optimizes" later. |
| 2 | Emitted contract dropped a `false` default | `prisma-next@0.12` drops a `@default(false)` literal on emit | Schema omits `@default(false)` on `User.emailVerified`; Better Auth always sets it (comment in `contract.prisma`) | 0.x emit bugs like this recur; each is a silent-data-shape risk until caught. |
| 3 | Replacing a recipe's ingredients left all-but-one old row behind | `db.orm.<Model>.delete()` deletes **only the first** matching row | Use `deleteAll()` / `deleteCount()` for set ops (caught in recipe edit Phase 3) | Easy to reintroduce; the single-vs-many terminal split is non-obvious. |
| 4 | No way to express `pg_trgm` similarity search in the ORM | Prisma Next has **no first-class raw-SQL lane** | Raw escape hatch via the separate pool (`raw-db.ts`), confined to ingredient search | Every raw query is hand-bound SQL outside the typed contract. |
| 5 | API churn across a minor bump | 0.x beta (0.12 → 0.13, commit `e4adc8c`) | `scripts/update-prisma-next.mjs` re-registers version-matched skills + re-emits + typechecks | Breaking changes between 0.x minors are expected until 1.0. |

**Process miss behind #1 (worth repeating):** the shared-pool change passed `bun test` (bun masked
the bug) and was never exercised in the **node** dev server, so the regression shipped and had to be
reverted. DB/runtime plumbing must be verified in the real app runtime (`bun run dev` + hit a
route), not just unit tests.

---

## The `pg_trgm` provisioning problem (the concrete trigger)

This is the sharpest open issue and likely the reason to do the iteration now.

- The extension + GIN indexes are created from **seed code**, so they only exist where/when the seed
  runs. They are **not** part of the Prisma Next contract, **not** covered by the marker, and **not**
  in any migration. `db verify` cannot see them.
- For a single local dev DB this works. For **any shared/staging/production** DB it's fragile: schema
  objects the app's search hard-depends on are provisioned as a side effect of seeding, decoupled
  from the migration that creates the `Ingredient` table.
- The migrations skill supports the right home for this: a migration with `createExtension` +
  `createIndex` (or a `rawSql(...)` op), keeping the DDL in the hashed, ordered history. The
  ingredient plan (`2026-06-09-…`) originally said "add a raw SQL migration enabling pg_trgm and a
  GIN trigram index" — that intent was satisfied via seed code instead, and should be revisited.

---

## Migration workflow gaps & needs

1. **Formal path never exercised.** No `migration plan` + `migrate` has ever run. The first time we
   do it, expect the **dev→ship transition** quirks the skill documents: an auto-baseline two-bundle
   emission (`null→hash`, then `hash→current`) on the empty graph, and `MIGRATION.HASH_NOT_IN_GRAPH`
   / `SNAPSHOT_MISSING` / `PATH_UNREACHABLE` if the `db` ref and graph disagree. We need to walk this
   once, deliberately, on a scratch DB — not discover it during a deploy.
2. **No migrate/verify scripts.** `package.json` has no `migration plan`, `migrate`, or `db verify`
   entries. A deploy story needs them.
3. **No runtime-apply.** Prisma Next does not apply pending migrations from app startup. A deploy
   pipeline must run `migrate` **before** the app boots. We have no pipeline defined yet.
4. **Extension/index DDL outside migrations** (see the pg_trgm section) — must move into the history.
5. **Seeds are scripts, not first-class.** `seed-recipes.mjs` / `seed-ingredients.mjs` are the
   documented workaround — acceptable, but note seeding currently double-duties as DDL provisioning
   (#4), which should be separated.
6. **No rename support.** A field rename plans as a destructive drop+add; needs a hand-edited
   `rawSql` `ALTER … RENAME` or a keep/backfill/drop two-migration pattern. Relevant as the schema
   matures.
7. **No squashing.** Migrations accumulate; only manual baseline-and-truncate exists. Not urgent.

---

## Process guardrails we've learned (carry into the fix)

- Verify DB/runtime plumbing in the **node** dev server, not just `bun test` (error #1).
- **Never** `db update` against a shared or production database — that path leaves no history.
- **Never** run schema/marker mutations against the owner's live dev DB mid-feature; use a scratch DB.
- Keep the raw-SQL escape hatch **confined** and routed through its own pool; it is the documented
  exception, not a general second data layer.

---

## Candidate directions (to weigh when planning — nothing decided)

- **Establish the formal migration path before the first deploy:** wire `migrate` / `migration plan`
  / `db verify` scripts; walk the dev→ship baseline once on a scratch DB; commit the first migration
  package(s) that capture current schema.
- **Move pg_trgm extension + GIN indexes into a migration** (`createExtension` + `createIndex`, or
  `rawSql`), and stop provisioning DDL from the seed.
- **Define the deploy pipeline step** that runs `migrate` before app start (no runtime-apply).
- **Keep watching 0.x→1.0;** file `prisma-next-feedback` for a first-class raw-SQL lane and
  runtime-apply if those needs recur. Re-evaluate the ORM only on the recorded revisit triggers
  (raw-SQL needs spread across many features, a feature gets blocked, or 0.x→1.0 stalls/breaks).

---

## Open questions for the planning iteration

- Do we baseline **now** (capture current schema as the first migration) or wait until a second
  environment forces it? (Leaning: now, while the schema is small and the cost is low.)
- Where does `migrate` run in the deploy pipeline, and against which credentials?
- After moving extension/index DDL into a migration, does the agent profile (PGlite) run `pg_trgm`?
  If not, this intersects the ADR 0001 "agent mode → Docker Postgres when a feature needs it" policy
  — the same `pg_trgm` verification gates both.
- Should the raw-SQL escape hatch be formalized (a thin typed helper) or kept minimal?

---

## References

- ADR 0003 — Prisma Next as ORM & data-contract layer (`docs/decisions/0003-prisma-next-orm.md`)
- ADR 0001 — Runtime profiles (PGlite-vs-Docker policy; intersects the pg_trgm gate)
- Skill — `.agents/skills/prisma-next-migrations/SKILL.md` (the authoritative workflow + error codes)
- Code — `src/prisma/db.ts`, `src/lib/server/raw-db.ts`, `src/lib/server/models/ingredient.ts`,
  `scripts/seed-ingredients.mjs`
- Related plan — `docs/plans/2026-06-09-inventory-ingredient-parser-and-reference-data.md`
