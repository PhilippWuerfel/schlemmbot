# schlemmbot — Inventory ingredient parser, autocomplete & reference data

**Status:** 📝 Planned (2026-06-09). To be recorded in a new ADR
`docs/decisions/0008-ingredient-reference-data.md` when the first phase lands.
Builds on the inventory feature from
[`0005-recipe-storage-and-ownership.md`](../decisions/0005-recipe-storage-and-ownership.md),
the localization layer from [`0007-localization.md`](../decisions/0007-localization.md),
and the database rules in [`../agent-rules/database.md`](../agent-rules/database.md).
Learning notes go to [`../learning/`](../learning/).

**Date:** 2026-06-09

**Goal:** make adding/maintaining pantry items **fast, easy, and intuitive**. Today a user fills
three separate fields (Name, Quantity, Unit) and has no search. After this change:

1. **One smart text field** — type `2 EL Olivenöl` / `500 g tomatoes` and we extract
   **name + quantity + unit** automatically, with a live preview of what we parsed.
2. **Autocomplete** of typical ingredients as you type the name, in the active locale (de/en),
   backed by a real food database (the **Bundeslebensmittelschlüssel 4.0**).
3. **Works with localization** — German UI suggests German names, English UI English names; the
   parser understands both languages' units and the de-DE comma decimal (`1,5`).

This also lays a **reference-data foundation** the roadmap's later features (nutrition/PHD scoring,
quantity scaling, recommendations) can build on — without building any of that now.

> **Scope discipline (owner, 2026-06-09):** **MVP only.** A lean `Ingredient` reference table
> (bilingual names only — **no** nutrition columns, **no** embeddings). **BLS-only** as the source
> (FoodData Central deferred). **No** manual curation of the list — a deterministic rule filter plus
> raw-first ranking. **No** unit *conversion* (we recognize and normalize units, we don't convert
> quantities). The app runtime stays **pure bun/TypeScript**; Python appears only as a one-time,
> non-runtime ETL tool.

---

## Audience & how to read this

The owner is a **Python/Django developer learning Svelte + SvelteKit + Prisma Next**. Every phase
states **why** before **how**, with a Django analogy where one helps. Legend (same as prior plans):

- 🤖 = Claude does it (mechanical / config / intricate scaffolding / the *first* example of a pattern)
- 🙋 = owner does it (the learning reps — Svelte/SvelteKit; or "run it and observe")

No teaching comments land in the code — explanations are collected in the learning doc.

**Delivery:** 5 phases, each an independently reviewable unit with its own commit and manual test
steps. Claude pauses for owner review between phases.

---

## Research summary (what grounded these decisions)

- **BLS 4.0 is CC BY 4.0 open data** (Max Rubner-Institut waived all license fees in 2025). We may
  embed, filter, and redistribute it **with attribution** ("Contains data from the
  Bundeslebensmittelschlüssel 4.0, © Max Rubner-Institut, CC BY 4.0").
- **The dataset:** one sheet, **7,140 foods × 418 columns** (`BLS Code` + German name + English name
  + 138 nutrients × 3 metadata columns). Bilingual in a single file.
- **Names are dish-level and scientific**, not colloquial. Measured on the real data: **2,577**
  entries are dish-like (`… mit …` / `… with …` / `/`), **1,440** are cooked-marked, **329** carry an
  explicit `, roh` / `raw`, and **2,815** are simple base names. A deterministic rule filter (drop
  dish-like + cooked) yields a **~3,000-item base pool** with no ML and no manual work.
- **The BLS code** is `[letter][6 digits]`; only the **leading letter = main food group** is
  documented for v4.0 (the digits' meaning — including preparation — is not). So the reliable
  raw/prepared signal is the **name convention**, not the code.
- **FoodData Central** (the other file on disk) is **395 English-only** foundation foods with **no
  German** and **no shared key** to BLS — ruled out for a bilingual app; kept as a *possible future*
  nutrient-depth overlay, not now.
- **Ingredient-line parsing libraries** (`parse-ingredient` JS, `parse-ingredients` Python) are
  English-centric and don't handle German units or comma decimals; a Python library also can't run
  in the SvelteKit runtime. A small **hand-rolled bilingual TS parser** fits best.

---

## Locked decisions

| Decision | Choice | Why |
| --- | --- | --- |
| Reference source | **BLS 4.0 only** (CC BY 4.0) | Only bilingual (de+en) option in one file; FDC has no German and no shared key. |
| Foundation depth | **MVP** — names only, no nutrition/embeddings | Roadmap-deferred; ship the feature, leave clean extension points. |
| Reference store | **Global `Ingredient` table + `pg_trgm`** fuzzy search | Server-side ranking; clean path to future nutrition joins. Reference data is owned by **no** user. |
| Search backend | **`pg_trgm` trigram search** — **no** `ILIKE`-fallback workaround | Typo-tolerant fuzzy autocomplete is the feature; chosen on **merit**, not on what the dev runtime supports. `pg_trgm` may be unavailable under `prisma dev`/PGlite — if so, **agent mode moves to Docker Postgres** (amend ADR 0001), never a parity workaround. The dev runtime serves the feature, not vice versa. **Verified in Phase 2.** |
| List curation | **Rule-filtered ~3k pool, no manual trim** | Deterministic + reproducible; raw-first ranking surfaces the right item. |
| Parser | **Hand-rolled bilingual TS** (`parse-ingredient` as reference only) | German units + comma decimals + canonicalization-against-our-table are exactly what a generic English lib doesn't give. |
| Inventory ↔ Ingredient link | **Nullable `InventoryItem.ingredientId` FK** | The join the foundation exists for; nullable so free-text custom items still work. Stores **no** nutrition. |
| ETL toolchain & home | **New top-level `tools/` + Python**, commits clean JSON; bun seed loads it | Owner-chosen: plants the documented non-runtime / future-DS home. App runtime stays pure bun/TS. |

> Django analogies up front: the `Ingredient` table is a **reference/lookup model** seeded from a
> **fixture**; `pg_trgm` search is Django's `django.contrib.postgres.search.TrigramSimilarity`; the
> Python ingest tool is a one-off **management command / data-prep script**; a remote function is a
> thin **DRF view** (validate → session → domain).

---

## Architecture at a glance

```
tools/ingredients-ingest/    # NON-RUNTIME. Python. Run once (or on BLS updates).
  ingest.py                  #   xlsx → rule-filter → dedupe → bilingual JSON
  custom_ingest.py           #   raw LLM output → validated custom entries
  custom-prompt.md           #   LLM prompt for generating custom entries
  pyproject.toml / .venv     #   .venv git-ignored
  README.md                  #   how to run + CC BY attribution
  out/ingredients-bls.json   #   COMMITTED BLS-only artifact (~3k items)
  out/ingredients-custom.json#   COMMITTED custom entries (CUSTOM-NNNNNN codes)
  out/ingredients.json       #   COMMITTED merged seed artifact (BLS + custom)

scripts/seed-ingredients.mjs # bun. Idempotent upsert of out/ingredients.json → DB (all profiles).

src/prisma/contract.prisma   # + model Ingredient ; + InventoryItem.ingredientId?
src/lib/server/models/ingredient.ts   # searchForTerm(term, locale, limit) — raw-first ranking
src/lib/inventory/parse.ts            # hand-rolled bilingual parser + unit dictionary (pure, tested)
src/lib/remote-functions/ingredient.remote.ts  # searchIngredients query (session-gated)
src/lib/inventory/SmartIngredientInput.svelte  # one field: parse preview + autocomplete dropdown
src/lib/i18n/messages.ts     # + en/de keys for the new UI
```

Data flow when adding an item: user types → `parse()` splits qty/unit/name (live preview) →
debounced `searchIngredients(name, locale)` → dropdown of canonical bilingual suggestions →
selecting one fills the canonical name + links `ingredientId`; submit still writes the existing
`name`/`quantity`/`unit` (plus the optional FK).

---

## Phase 1 — BLS ingest tool (`tools/`, new) + committed seed JSON

**Why:** establish the non-runtime tooling home the owner asked for, and turn the messy 7,140-row
xlsx into a clean, committed, ~3k-row bilingual JSON the app can seed from — deterministically, so
re-running on a future BLS release reproduces the same shape.

- 🤖 Create `tools/` (top-level, explicitly outside `src/` runtime) with `tools/README.md` stating:
  Python is **dev/ETL-only, never in the app runtime or CI-required path**.
- 🤖 `tools/ingredients-ingest/`: `pyproject.toml` (or `requirements.txt`) pinning `openpyxl`; `README.md`
  with run instructions **and the CC BY 4.0 attribution**; a `.venv` (git-ignored).
- 🤖 `tools/ingredients-ingest/ingest.py`:
  - Read `BLS_4_0_Daten_2025_DE.xlsx` (columns A=`BLS Code`, B=German name, C=English name).
  - **Rule filter:** drop dish-like (`… mit …`, `… with …`, contains `/`) and cooked-marked
    (`, gebraten|gekocht|gebacken|gedünstet|gegart|gegrillt|frittiert|gedämpft|geräuchert|blanchiert|paniert|geschmort`)
    entries. Keep the rest (~3k).
  - Derive `isRaw` = name carries `, roh` / `raw` **or** has no preparation qualifier.
  - Keep `blsGroup` = the code's leading letter (food group), `null`-able; no human labels for MVP.
  - Dedupe by `blsCode`; emit `out/ingredients.json` as
    `[{ blsCode, nameDe, nameEn, isRaw, blsGroup }]`, sorted by `nameDe`.
- 🤖 `.gitignore`: add `tools/**/.venv/`, `__pycache__/`, `*.pyc`. **Commit** `out/ingredients.json`.
- 🙋 Run it (`python tools/ingredients-ingest/ingest.py`), eyeball the output.

> Django analogy: this is a `manage.py`-style data-prep command that emits a **fixture** — the app
> never imports it; it just reads the committed JSON it produces.

**Source path note:** the BLS files live at `/home/heckmeck/dev/local/tmp/BLS_4_0_2025_DE/` (outside
the repo). The tool takes the xlsx path as an argument; only the *derived* JSON is committed.

**Verify (owner manual test):** `python tools/ingredients-ingest/ingest.py <path>` produces
`out/ingredients.json` with **~3,000** items; spot-check that `Tomate roh`/`Tomato raw`, `Mehl`,
`Olivenöl`, `Tofu` are present and that `Hühnersuppe mit …` is **absent**.

---

## Phase 2 — Schema, reference model, seed & search (server)

**Why:** the autocomplete needs a queryable, seeded, **global** table (not per-user) and a search
function that ranks sensibly — with a search strategy that works identically in **every** runtime
profile (the golden-rule parity requirement).

- 🤖 **First: verify `pg_trgm`** under `prisma dev`/PGlite (agent profile) **and** Docker Postgres.
  Record the result in the phase report. `pg_trgm` is a **hard dependency** of the search — this
  check does **not** decide whether we use trigram (we do); it decides **which database the agent
  profile runs**: if PGlite supports `pg_trgm`, keep agent mode on `prisma dev`; if it doesn't,
  **switch agent mode to a dedicated Docker Postgres** (per ADR 0001's amended policy). No `ILIKE`
  fallback is written either way — we don't work around the dev runtime.
- 🤖 `src/prisma/contract.prisma`:
  ```prisma
  model Ingredient {
    id        String   @id
    blsCode   String   @unique
    nameDe    String
    nameEn    String
    isRaw     Boolean  @default(false)
    blsGroup  String?
    createdAt DateTime @default(now())
    inventoryItems InventoryItem[]
  }
  ```
  Add to `InventoryItem`: `ingredientId String?` + `ingredient Ingredient? @relation(fields: [ingredientId], references: [id])`. Reference rows are **not** deleted with a user, so the FK is
  `SetNull`/optional — no cascade. Apply via `bun run db:update`, then `bun run contract:emit`
  (follow `.agents/skills/prisma-next-migrations`).
  > **Coverage signal (deliberate):** submit always persists the raw `name`, even when nothing was
  > picked — so `ingredientId IS NULL` rows are **retained on purpose** as the foundation-coverage
  > signal. They answer "what do users type that BLS doesn't cover?" (group unlinked names) and,
  > with a `LEFT JOIN`, "which BLS entries does nobody pick?" (the `Tomate roh` vs `Tomate frisch`
  > question, answered empirically). This is the **same** coverage measurement the Epicure gate in
  > [`0006-ai-cooking-companion.md`](../decisions/0006-ai-cooking-companion.md) prescribes. Record
  > this retention rationale in ADR 0008.
- 🤖 **Search index/extension:** add a raw SQL migration enabling `pg_trgm` and a GIN trigram index on
  `nameDe`/`nameEn`. `pg_trgm` is the single search mechanism in **all** profiles — **no** `ILIKE`
  fallback path. (If PGlite can't run the extension, agent mode runs a dedicated Docker Postgres
  instead, per the verify step above — we don't degrade the feature for the dev runtime.)
- 🤖 `src/lib/server/models/ingredient.ts` (per database rule — one file per model):
  `searchForTerm(term, locale, limit = 8)`. Matches `term` against **both** name columns
  (case-insensitive), ranked: exact/prefix match in the active-locale name > word-boundary >
  **trigram similarity** (typo-tolerant), then **`isRaw` first**, then shorter name first. Returns `{ id, nameDe, nameEn, isRaw }[]`.
  Empty/very-short `term` → `[]`.
- 🤖 `scripts/seed-ingredients.mjs` (mirrors `seed-recipes.mjs`): read `tools/ingredients-ingest/out/ingredients.json`,
  idempotent upsert by `blsCode`. Add `"db:seed:ingredients"` to `package.json`. This seed must run
  in **every** profile (reference data is part of a working app).
- 🙋 (learning rep) thread the new model through `src/lib/server/models/ingredient.ts` following the
  existing `inventory.ts` query style (`db.orm…`).

> Django analogy: `Ingredient` is a lookup model with a `loaddata`-style seed; `searchForTerm` is a
> `QuerySet` ordered by `TrigramSimilarity` (`django.contrib.postgres.search`); the FK is a nullable `ForeignKey(..., on_delete=SET_NULL)`.

**Verify:** `bun run test:db` — model tests cover: German term and English term both match; raw-first
ordering (`Tomate roh` ranks above a tomato dish); `limit` respected; seed idempotency (run twice →
same row count). Manually confirm seed runs under `prisma dev` (agent profile).

---

## Phase 3 — The bilingual parser (`src/lib/inventory/parse.ts`, new)

**Why:** the "one text field" magic. Pure, framework-free, fully unit-tested in isolation before any
UI depends on it — the highest-leverage place to be rigorous.

- 🤖 A bilingual **unit dictionary**: canonical token + aliases per locale, e.g.
  `g` (Gramm/gram), `kg`, `mg`, `ml`, `l` (Liter/litre), `EL` (Esslöffel/tbsp), `TL` (Teelöffel/tsp),
  `Stück` (Stk/pcs/piece), `Prise` (pinch), `Bund` (bunch), `Becher` (cup), `Dose` (can/tin),
  `Packung` (Pck/pack), `Scheibe` (slice). Case-insensitive lookup.
- 🤖 `parse(input): { quantity: number | null; unit: string | null; name: string }`:
  - Optional leading quantity: integer/decimal with **dot or comma** (`1,5` → `1.5`), simple
    fractions (`½`, `1/2`) → number. (Ranges like `2-3` → take the first number for MVP.)
  - Optional unit: next token matched against the dictionary → canonical token.
  - Remainder (trimmed) = `name`. If the first token isn't a quantity, the **whole string is the
    name** (`Milch` → `{ quantity: null, unit: null, name: 'Milch' }`).
  - Subsumes the form's current comma-decimal/NaN handling (which then gets deleted in Phase 4).

> Django analogy: a small parser util you'd unit-test in `tests/` with `@pytest.mark.parametrize` —
> no framework, just input → structured output.

**Verify:** `bun test src/lib/inventory/parse.test.ts` — cases incl. `2 EL Olivenöl`, `1,5 kg Mehl`,
`500 g tomatoes`, `3 Tomaten` (qty, no unit), `Milch` (name only), `2 tbsp olive oil`, alias
normalization (`Esslöffel` → `EL`), and a leading non-number (`tomatoes 500g` stays name-led).

---

## Phase 4 — Remote function + smart input UI

**Why:** wire the parser + search into the actual add-item experience, mobile-first, in both locales.

- 🤖 `src/lib/remote-functions/ingredient.remote.ts`: `searchIngredients` **query** — validate input
  (`{ term, locale, limit }` via a small Zod schema in `src/lib/schemas/`), require a session
  (`requireUser()`), delegate to `ingredient.searchForTerm`. No owner check — reference data is global
  (call this out in the ADR; it's the one read that isn't user-scoped).
- 🙋 `src/lib/inventory/SmartIngredientInput.svelte` (the main Svelte learning rep):
  - One `Input`; on each keystroke run `parse()` and show a **live preview** (chips: Name · Menge ·
    Einheit) so the user trusts the extraction.
  - **Debounced** (~150 ms) `searchIngredients(parsed.name, locale)` → dropdown (shadcn `Command` +
    `Popover`; add via `bunx shadcn-svelte add command popover` if missing). Keyboard nav + click.
  - Selecting a suggestion fills the canonical localized name and records `ingredientId`, **keeping**
    the parsed quantity/unit. Emits `{ name, quantity, unit, ingredientId }`.
  - Svelte 5 runes only; `$state`/`$derived`/`$props`.
- 🙋 Wire into `src/routes/(app)/inventory/+page.svelte`'s **add** card. The **edit** sheet keeps the
  explicit three fields (already fine; no regression). Update `InventoryItemInput`/the inventory model
  to accept the optional `ingredientId`.
- 🤖 i18n: add en/de keys (`inventory_smart_placeholder` = `e.g. 2 tbsp olive oil` / `z. B. 2 EL Olivenöl`,
  `inventory_parsed_name/qty/unit`, `inventory_no_matches`, etc.) to `messages.ts`.
- 🙋 Responsive check (mobile + desktop, per `responsive-ui.md`); self-verify with the playwright-cli
  skill (log in as the seeded demo user, type `2 EL Olivenöl`, assert preview + a suggestion + saved row).

> Django analogy: `searchIngredients` is a DRF list endpoint with a `?term=` filter; the component is
> the autocomplete widget that calls it. The remote function is the **only** way the browser touches
> this data (golden rule: no DB from the client).

**Verify:** `bun test src/lib` (remote: unauthenticated rejected, authed returns matches);
`bun run check`; manual: type in both locales → correct-language suggestions; pick one → fields fill;
save → row appears; reload → persisted.

---

## Phase 5 — Docs, ADR, attribution & roadmap

**Why:** record the architecture decision, satisfy CC BY attribution, and keep the multi-agent docs
in sync.

- 🤖 New ADR `docs/decisions/0008-ingredient-reference-data.md`: BLS-only + CC BY attribution; global
  (non-user-owned) reference table; `pg_trgm` trigram search (no `ILIKE` workaround; agent mode →
  Docker Postgres if PGlite lacks it, per ADR 0001); hand-rolled parser; `tools/` Python boundary
  (non-runtime); the one un-owner-scoped read.
- 🤖 **Attribution (CC BY 4.0):** credit line in `tools/ingredients-ingest/README.md` **and** a subtle in-app
  data-source note (e.g. a line in the User tab or a small `/credits`): "Ingredient data:
  Bundeslebensmittelschlüssel 4.0, © Max Rubner-Institut, CC BY 4.0."
- 🤖 Update `docs/architecture.md` (the new reference-data layer + `tools/` home), `AGENTS.md` (new
  Common Task: "Update the ingredient reference data → `tools/ingredients-ingest` + `db:seed:ingredients`"),
  `docs/agent-rules/database.md` (note the one global, non-user-owned table), and
  `docs/product/roadmap.md` (move the near-term inventory/parser item to **Shipped**).
- 🤖 `docs/learning/ingredient-parser.md` — why-before-how walkthrough for the owner (reference data
  vs owned data, trigram search, the parser grammar, the Svelte autocomplete component).
- 🤖 Run `bun run docs:check`.

---

## Tests (per `docs/agent-rules/testing.md`)

- **Parser** (`parse.test.ts`): the matrix in Phase 3 (units, comma decimals, fractions, name-only,
  bilingual, alias normalization).
- **Search model** (`ingredient.test.ts`): de & en term match; raw-first ordering; `limit`; empty
  term → `[]`; seed idempotency.
- **Remote** (`ingredient.remote.test.ts`): unauthenticated rejected; authed returns ranked matches.
- **i18n**: the existing `de`-has-every-`en`-key test guards the new keys automatically.
- **E2E (optional, playwright-cli):** demo user types `2 EL Olivenöl` → preview + suggestion + saved
  row; switch to English → English suggestions.

## End-to-end verification

1. `python tools/ingredients-ingest/ingest.py <xlsx>` → ~3k-item `out/ingredients.json`.
2. `bun run db:seed:ingredients` under **agent** (`prisma dev`) and **dev** (Docker) profiles.
3. `bun run check` + `bun test src/lib` + `bun run test:db`.
4. `bun run dev`, log in as the seeded demo user → Inventory → type `2 EL Olivenöl`: preview shows
   Name `Olivenöl` · Menge `2` · Einheit `EL`; a suggestion appears; pick it; save → row shows.
   Switch to Deutsch/English → suggestion language follows.
5. `bun run docs:check`.

## Risks & mitigations

- **`pg_trgm` under PGlite (agent profile).** `pg_trgm` is a hard dependency, **not** hedged with an
  `ILIKE` fallback. If PGlite can't run it, **agent mode switches to a dedicated Docker Postgres**
  (per ADR 0001's amended policy) rather than degrading the feature — the dev runtime serves the
  feature, not vice versa. *Verified in Phase 2.*
- **Residual name noise** (e.g. `Roquefort mind. 50 % Fett i. Tr.`). Accepted for MVP; raw-first +
  prefix ranking keeps common staples on top. A manual trim pass is a later option.
- **Unit ambiguity** (`l` vs `1`, German `EL` vs a name starting with "El…"). Parser only treats a
  token as a unit when a **quantity precedes it**; otherwise it's part of the name.
- **Seed drift on BLS updates.** The ingest is deterministic; re-running on a new BLS release
  regenerates the JSON; the seed upserts by `blsCode`.

## Future extension point — canonicalizing recipe ingredients (deferred, not in this plan)

**Why this is recorded here.** This plan introduces the canonical `Ingredient` table and links
**`InventoryItem`** to it (`ingredientId?`), but leaves **`RecipeIngredient`** as free-text. That
creates a deliberate **asymmetry** worth naming so it stays a *choice*, not an accident:

| Model | Linked to canonical `Ingredient`? | Source of the name |
| --- | --- | --- |
| `InventoryItem` | ✅ nullable `ingredientId` FK (this plan) | user **picks** a suggestion in the smart input |
| `RecipeIngredient` | ❌ free-text only | LLM emits it (already structured `name`/`amount`/`unit` via `recipeDraftSchema`) |

**Clarification on "free text."** Recipe ingredients are *already* structured — generation uses
`streamText` + `Output.object({ schema: recipeDraftsSchema })`, so `name`/`amount`/`unit` are
discrete, schema-validated fields. The gap is **not** format; it is that the `name` *value*
(`"ripe tomatoes"`) is free-form natural language and points at **no** canonical row. Telling the
LLM to "return JSON" therefore changes nothing here — that already happens.

**What adoption would mean.** Add a nullable `RecipeIngredient.ingredientId` FK (mirroring
`InventoryItem`), plus a **resolution step** that runs each generated `name` through the same
`ingredient.searchForTerm` this plan builds and attaches the FK on a confident match (nullable, so
unmatched names still persist). No new infra — it reuses the search built in Phase 2.

**Trade-off (be critical).**
- **For:** symmetry. The moment inventory *and* recipes resolve to the same canonical nodes, a
  per-user **bipartite ingredient↔recipe graph** falls out of existing tables — answerable in plain
  SQL (`GROUP BY ingredient, COUNT(DISTINCT recipe)`), **no graph DB**. It unlocks pantry set-cover
  ("this foundation of staples covers most of your recipes"), "what can I cook right now," and
  ingredient-centrality insights. It also feeds the **same coverage measurement** that gates the
  Epicure outlook in [`0006-ai-cooking-companion.md`](../decisions/0006-ai-cooking-companion.md).
- **Against:** LLM recipe names are **messier** than picked inventory items (`"2 ripe tomatoes,
  diced"` vs a selected `Tomate`). Coverage of the ~3k raw-first pool against arbitrary generated
  names is **unmeasured**, and a wrong auto-match is worse than no match. The resolution step adds
  latency/cost to generation.

**Decision: defer.** No feature consumes this graph yet (substitution, pantry-coverage, and
analytics are all roadmap-deferred), so building it now violates MVP discipline. Revisit when a
**consuming feature** lands — and measure pool-vs-recipe-name coverage *before* committing, exactly
as Epicure's gate prescribes. **Forward this note into ADR 0008** so the asymmetry is documented as
intentional. (Epicure embeddings are *orthogonal*: they encode ingredient↔ingredient culinary
similarity for substitution, not per-user recipe↔ingredient usage — they could later *enrich* this
graph's nodes but cannot *produce* its edges.)

> Django analogy: today `RecipeIngredient.name` is a `CharField`; adoption would add a nullable
> `ForeignKey(Ingredient, on_delete=SET_NULL)` populated by a post-generation `get_or_none`-style
> fuzzy lookup — the bipartite graph is then just the join, queried with `annotate`/`Count`, not a
> separate graph store.

---

## Out of scope (deferred)

- Nutrition columns / PHD scoring on `Ingredient`; FoodData Central composition or overlay.
- Embeddings / `pgvector`, ingredient-similarity, recommendations.
- A synonyms table (beyond the two BLS names) and locale-prefixed URLs.
- Unit **conversion** (we normalize units, we don't convert quantities) and quantity **scaling**
  (separate roadmap item).
- Manual curation of the ingredient list; promoting cooked/dish entries into the autocomplete pool.
- Reworking the **edit** form (keeps its explicit three fields).
- **Canonicalizing `RecipeIngredient`** (a `ingredientId` FK + LLM-name resolution) and the per-user
  ingredient↔recipe graph it would unlock — see *Future extension point* above; deferred until a
  consuming feature exists.
