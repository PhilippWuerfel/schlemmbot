# Learning notes — Ingredient parser, autocomplete & reference data

Companion to [`../plans/2026-06-09-inventory-ingredient-parser-and-reference-data.md`](../plans/2026-06-09-inventory-ingredient-parser-and-reference-data.md)
and ADR [`../decisions/0008-ingredient-reference-data.md`](../decisions/0008-ingredient-reference-data.md).
Teaching content lives here (not in code comments). Each section: **why** the design is what it is,
the Django→SvelteKit analogy, and open questions worth discussing.

---

## Reference data vs owned data

**Why.** Everything you've built so far is **owned** — a `Recipe`/`InventoryItem` belongs to a user,
and every query filters by `userId` (the security boundary). The ingredient catalog is different: it's
**reference data** — a shared lookup table owned by nobody, the same for every user. So `Ingredient`
has no `userId`, and `searchIngredients` is the one read that is session-gated (you must be logged in)
but **not** owner-scoped (there's no "your" ingredients).

**Django analogy.** This is the distinction between a model with `ForeignKey(User)` and a plain lookup
model (think `django.contrib.contenttypes` or a `Country` table you `loaddata` from a fixture). Nobody
owns `Country`; you don't filter it by user. `Ingredient` is that.

**No stored link back to owned data.** `InventoryItem` has **no** `ForeignKey(Ingredient)`. The
catalog is pure reference data; the autocomplete just fills the canonical name into the text field
(spelling help), and the pantry row stores plain `name`/`quantity`/`unit`. Coverage — "what do people
type that our catalog doesn't cover yet?" — is a later name-diff query over the inventory names, not a
stored FK. (In Django terms: don't add the `ForeignKey` until a view actually `select_related()`s it;
until then a management-command report comparing names is simpler *and* sees hand-typed items too,
which a stored link would miss.)

## The BLS data is a fixture, and `tools/` is `manage.py`

**Why.** The Bundeslebensmittelschlüssel ships as a 7,140-row spreadsheet of dish-level, scientific
names. We don't want messy data or a Python dependency in the running app. So a one-time script
(`tools/ingredients-ingest/ingest.py`) rule-filters it down to ~3k base ingredients and writes a committed
`out/ingredients.json`. The app **never runs the script** — it only reads the JSON, which a bun seed
loads into the table.

**Django analogy.** `ingest.py` is a `manage.py` data-prep command that emits a **fixture**;
`scripts/seed-ingredients.mjs` is `loaddata`. `tools/` is where one-off/data-science scripts live —
explicitly outside the app runtime (which stays pure bun/TypeScript). Python is allowed there; it just
never runs in production.

**Determinism matters.** The filter is pure rules (drop `… mit …`/`… with …` dishes and cooked
participles; keep `/`-synonym staples like `Rote Rübe/Rote Bete`). Re-running on a new BLS release
reproduces the same shape, and the seed **upserts by `blsCode` and prunes** anything no longer present —
so the table always matches the committed JSON, no manual cleanup.

## `pg_trgm` is `TrigramSimilarity`, and it earned its place

**Why.** "Type a few letters, get fuzzy, typo-tolerant matches" is the feature. Plain `LIKE '%x%'`
can't do typos or ranking. Postgres's `pg_trgm` extension breaks text into 3-character grams and scores
similarity — exactly what autocomplete needs. We chose it on merit and then **verified it runs under the
agent database (PGlite)** too, rather than dumbing the feature down to `ILIKE` for the dev runtime.

**Django analogy.** This is `django.contrib.postgres.search.TrigramSimilarity` + a `GinIndex(... ,
opclasses=['gin_trgm_ops'])`, which in Django also requires the `TrigramExtension()` migration. Same
moving parts; we just wrote the SQL by hand.

**Open question / the escape hatch.** Prisma Next (our ORM) has **no raw-SQL lane** yet — and
`similarity()` / a `gin_trgm_ops` index can't be expressed in its query builder. So `models/ingredient.ts`
drops to a raw `pg.Pool` (`raw-db.ts`) for this one query. That's the equivalent of Django's
`connection.cursor()` when the ORM can't express something. It's deliberately confined to one model and
documented in the ADR — not a general second data layer. (We learned the hard way *not* to share that
pool with the ORM — see `reference-prisma-next-pool-binding-pitfall` in memory.)

## The parser: a pure function you can hammer with tests

**Why.** `parse('2 EL Olivenöl') → { quantity: 2, unit: 'EL', name: 'Olivenöl' }`. Keeping it a pure,
framework-free function (`src/lib/inventory/parse.ts`) means it's the highest-leverage place to be
rigorous: 18 unit tests cover comma decimals (`1,5`), dot decimals, fractions (`½`, `1/2`), ranges
(`2-3` → first), glued units (`500g`), bilingual unit aliases (`Esslöffel`/`tbsp` → `EL`), and the
"no leading number → it's all a name" rule.

**Django analogy.** A small util you'd unit-test with `@pytest.mark.parametrize` — input → structured
output, no framework. The one subtlety worth internalizing: a token is only treated as a **unit** when a
**quantity precedes it**, so `Milch` (just a name) and `2 EL Milch` (qty + unit + name) both parse
correctly, and `Esslöffel` alone stays a name.

## The Svelte autocomplete: runes, debounce, and a hand-rolled combobox

**Why runes.** `SmartIngredientInput.svelte` is the Svelte 5 learning piece. `$state` holds the text,
the suggestions, and the active option; `$derived` recomputes the parse preview on every keystroke with
no manual wiring. Coming from Django templates, the mental shift is: there's no request/response per
keystroke — state lives in the component and the UI reacts.

**Why debounce.** Every keystroke would otherwise fire a DB query. A 150 ms `setTimeout` (cleared on the
next keystroke) means we only search when the user pauses. The search itself calls the
`searchIngredients` **remote function** — the *only* way the browser touches this data (golden rule: no DB
from the client; the remote function is a thin DRF-style view: validate → require session → delegate).

**Why hand-rolled.** The dropdown is a plain `role=listbox` with `aria-activedescendant` and arrow/enter/
escape handling, styled with shadcn tokens — instead of pulling in shadcn's `Command`+`Popover`. Fewer
moving parts, nothing to fetch, and it taught the combobox a11y pattern directly. One gotcha learned: the
dropdown is `position: absolute`, so a parent card's `overflow-hidden` clips it — the add card needs
`overflow-visible`.

**The payoff.** Picking a suggestion rewrites the field to the canonical name (keeping your qty/unit), so
the saved pantry item uses BLS spelling. Submit writes just name/quantity/unit — no link is stored. The
canonical identity is reconstructable later from the name via `searchForTerm`, so we don't persist it
until a feature (pantry coverage, "what can I cook") actually reads it.

## Open questions worth discussing

- **Name verbosity.** Canonical names keep BLS form (`Rote Rübe/Rote Bete, roh`). Should we add a light
  display-cleanup (strip `, roh`, take the first synonym), or keep raw names faithful?
- **When (if ever) to persist a canonical link.** Today nothing stores `ingredientId`; coverage is a
  name-diff query. If a feature needs per-item canonical identity, is a stored FK worth its upkeep, or is
  resolving names on read (via `searchForTerm`) enough?
- **The index lives outside the PSL contract.** PSL can't express a `gin_trgm_ops` operator-class index, so
  the `pg_trgm` extension + GIN indexes are hand-written `rawSql` ops on the baseline migration (replayable,
  applied on every `db:reset`/deploy), with `ensureTrigramSearch()` as the idempotent fallback for tests and
  any DB reached via a non-migrate path. See ADR 0008 + `docs/learning/prisma-next-migrations.md`.
