# ADR 0008: Ingredient reference data — BLS 4.0, global table, pg_trgm search

## Status

Accepted (2026-06-10). Implements the plan
[`../plans/2026-06-09-inventory-ingredient-parser-and-reference-data.md`](../plans/2026-06-09-inventory-ingredient-parser-and-reference-data.md).
Builds on the inventory model from [`0005-recipe-storage-and-ownership.md`](./0005-recipe-storage-and-ownership.md),
the localization layer from [`0007-localization.md`](./0007-localization.md), the runtime
profiles from [`0001-runtime-profiles.md`](./0001-runtime-profiles.md), and the ORM choice from
[`0003-prisma-next-orm.md`](./0003-prisma-next-orm.md).

## Context

Adding a pantry item meant filling three separate fields (Name, Quantity, Unit) with no search.
We want one smart text field — type `2 EL Olivenöl` / `500 g tomatoes` and have name + quantity +
unit extracted — plus autocomplete of typical ingredients in the active locale (de/en), backed by
a real food database. This also lays a reference-data foundation later features (nutrition/PHD
scoring, scaling, recommendations) can build on, without building any of that now.

## Decision

**Source: Bundeslebensmittelschlüssel (BLS) 4.0 only, CC BY 4.0.** The only bilingual (de + en)
option in one file (7,140 foods). FoodData Central is English-only with no shared key — ruled out
for a bilingual app, kept as a *possible future* nutrient overlay. A one-time Python ETL under
`tools/bls-ingest/` rule-filters the spreadsheet to a ~3k base pool and emits a committed
`out/ingredients.json`; the app never runs the tool, only reads the JSON it produces. **The app
runtime stays pure bun/TypeScript** — `tools/` is the documented non-runtime / future data-prep
home.

**Rule filter (deterministic, no manual curation).** Drop dish-like entries (`… mit …` / `… with …`)
and cooked-preparation participles matched as whole words anywhere (`gekocht`, `gedünstet`, …). We
do **not** treat `/` as a dish marker — BLS uses it to list regional synonyms of one base food
(`Rote Rübe/Rote Bete, roh`), so dropping on `/` would lose real staples. Each row carries `isRaw`
(the raw-first ranking signal: explicitly `, roh`/`raw`, or no preparation qualifier) and `blsGroup`
(the code's leading-letter food group). Residual name noise (e.g. pastry/`Mürbeteig` entries) is
accepted for MVP; raw-first + prefix ranking keeps common staples on top.

**Store: a global `Ingredient` table owned by no user.** This is the **one** table that is not
user-scoped, and `searchIngredients` is the **one** read that is intentionally not owner-scoped
(it is still session-gated). `InventoryItem` gains a nullable `ingredientId` FK
(`onDelete: SetNull`) linking a pantry item to its canonical ingredient; nullable so free-text
custom items still work. **`ingredientId IS NULL` rows are retained on purpose** as the
foundation-coverage signal — they answer "what do users type that BLS doesn't cover?" (and, via a
`LEFT JOIN`, "which BLS entries does nobody pick?"). This is the same coverage measurement the
Epicure gate in [`0006-ai-cooking-companion.md`](./0006-ai-cooking-companion.md) prescribes.

**Search: `pg_trgm` trigram search — no `ILIKE`-only fallback.** Typo-tolerant fuzzy autocomplete
is the feature; chosen on merit, not on what the dev runtime supports. `searchForTerm(term, locale,
limit)` matches both name columns case-insensitively and ranks: exact/prefix in the active-locale
name > substring/word > pure trigram similarity, then `isRaw` first, then shorter name. **Verified
that `pg_trgm` works under both PGlite (agent, PostgreSQL 17.5 wasm) and Docker Postgres (dev,
17.9)** — so **agent mode stays on `prisma dev`**; ADR 0001 is unchanged (no Docker switch needed).

**Raw-SQL escape hatch (a deliberate, contained exception).** Prisma Next exposes no user-facing
raw-SQL lane, and trigram search (`similarity()`, the `%` operator, a `gin_trgm_ops` operator-class
index) cannot be expressed by its query builder. So the ingredient search runs hand-written SQL on
a **separate `pg.Pool`** (`src/lib/server/raw-db.ts`), confined to `models/ingredient.ts`. It uses
the same `DATABASE_URL`, so it follows the active profile. We do **not** share one pool with the
Prisma Next runtime (handing it our pool via the `pg:`/`binding` option broke the runtime's marker
read under Vite SSR — see `reference-prisma-next-pool-binding-pitfall`). Everything else uses the ORM.

**Search infra (extension + GIN index) is provisioned by the seed.** The `pg_trgm` extension and
the `gin_trgm_ops` indexes on `nameDe`/`nameEn` are created idempotently by `ensureTrigramSearch()`,
called by the ingredient seed (which runs in every profile) and the model tests — because PSL can't
express an operator-class index and this repo's solo-dev workflow is `db update` (which doesn't
manage extensions). Moving this provisioning into a formal Prisma Next migration is the production
path, parked on the `prisma-migrations-and-deploy` branch until the MVP deploy (see that branch's
plan doc). `db update` for solo dev → `migration plan`/`migrate` for production is Prisma Next's own
prescribed staging.

**Parser: hand-rolled bilingual TypeScript** (`src/lib/inventory/parse.ts`). German + English unit
aliases, de-DE comma decimals (`1,5`), simple and unicode fractions, ranges (first number); a token
is treated as a unit only when a quantity precedes it. Generic English ingredient-line libraries
don't handle German units or comma decimals and can't canonicalize against our table.

**UI.** `SmartIngredientInput.svelte` (Svelte 5 runes): one field → live parse preview (chips) +
debounced (~150 ms) `searchIngredients` dropdown. The dropdown is a hand-rolled accessible combobox
(`role=combobox/listbox/option`, `aria-activedescendant`, arrow/enter/escape) styled with shadcn
tokens — chosen over shadcn `Command`+`Popover` to avoid a registry dependency and keep it
self-contained. Picking a suggestion fills the canonical localized name and records `ingredientId`,
keeping the parsed quantity/unit. The inventory **add** card uses it; the **edit** sheet keeps the
explicit three fields (editing there clears `ingredientId` — a manual edit is a free-text item).

**Attribution (CC BY 4.0).** A credit line lives in `tools/bls-ingest/README.md` and a subtle in-app
note on the User tab: "Ingredient data: Bundeslebensmittelschlüssel 4.0, © Max Rubner-Institut,
CC BY 4.0."

## Consequences

- Updating the reference data is a one-time, reproducible step: re-run `tools/bls-ingest` on a new
  BLS release, commit the regenerated JSON, run `bun run db:seed:ingredients`. The seed upserts by
  `blsCode` and **prunes** codes no longer present, so a re-seed fully reflects the committed JSON.
- A second connection pool exists alongside the ORM's. Justified and contained (one model); the
  alternative — degrading the feature to `ILIKE` — was explicitly rejected.
- The extension/index live outside the contract, so `db update` sees them as drift and would offer
  to drop them; the seed recreates them. This friction is resolved by the parked migration-system
  adoption (which makes them tracked, replayable DDL) at the deploy gate.

## Future extension point — canonicalizing `RecipeIngredient` (deferred)

This plan links **`InventoryItem`** to the canonical `Ingredient` but leaves **`RecipeIngredient`**
free-text — a deliberate asymmetry. Adopting it would add a nullable `RecipeIngredient.ingredientId`
and a resolution step running each generated name through this same `searchForTerm`. The moment both
resolve to the same canonical nodes, a per-user bipartite ingredient↔recipe graph falls out of the
existing tables in plain SQL (no graph DB), unlocking pantry set-cover and "what can I cook now."
**Deferred** until a consuming feature lands, and pool-vs-recipe-name coverage must be measured first
(LLM names are messier than picked items) — exactly as the Epicure gate prescribes.

## Alternatives considered

- **FoodData Central** as the source: rejected — English-only, no German, no shared key to BLS.
- **`ILIKE`-only search** (to avoid `pg_trgm` under PGlite): rejected — it degrades the feature for
  the dev runtime; instead we verified `pg_trgm` works under PGlite. The runtime serves the feature.
- **A generic ingredient-parsing library**: rejected — English-centric, no German units / comma
  decimals, and can't run inside the SvelteKit runtime (Python) or canonicalize against our table.
- **Nutrition columns / embeddings now**: out of scope — names only for MVP; clean extension points
  left for a later nutrient overlay and Epicure similarity.
