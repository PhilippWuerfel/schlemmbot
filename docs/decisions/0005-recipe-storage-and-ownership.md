# ADR 0005: Recipe ingredient/step storage and app-entity ownership

## Status

Accepted

> **Update (ADR 0013):** Prisma ORM 8 emits `@default(false)`; `Recipe.isFavorite`, `Ingredient.isRaw` and `User.emailVerified` now carry it. Creation paths still set the values explicitly.

## Context

The MVP data models (see `docs/plans/2026-06-04-mvp-data-models-and-ux-foundation.md`)
introduced `Recipe` detail data plus two new owned entities (`InventoryItem`,
`UserPreferences`). Two recurring schema questions needed a recorded answer so future
models follow one pattern:

1. How to store a recipe's ingredients and steps.
2. How app-owned rows reference their owning user.

## Decision

**Recipe storage is hybrid.** Ingredients are a related `RecipeIngredient` table (a real
`@relation` foreign key to `Recipe`, `onDelete: Cascade`); steps are a `Json?` column on
`Recipe` (an ordered `string[]`). Ingredients stay queryable for future
inventory-matching / shopping lists / autocomplete; steps are right-sized ordered text
that nothing queries into.

**Ownership is a real foreign key.** App-owned entities (`Recipe`, `InventoryItem`,
`UserPreferences`) carry a `userId String` column **and** a real `@relation` FK to `User`
with `onDelete: Cascade` — the same shape the Better-Auth-owned tables (`Session`,
`Account`) use. The FK makes ownership a DB-enforced guarantee: Postgres rejects an app row
whose `userId` points at no real user, and deleting a user cascades their rows away — this
is the cleanup mechanism behind account deletion. **App-to-app** parent/child links use a
real `@relation` FK (`RecipeIngredient → Recipe`); a child like `RecipeIngredient` carries
**no** `userId` — it is owned *transitively* through its parent and cascades two levels
(`User → Recipe → RecipeIngredient`).

Owner-scoping and the FK do **different** jobs, so the schema uses both: owner-scoped
queries (filter by `userId` inside the model) are the **security** boundary that stops user
A touching user B's rows; the FK is the **integrity** guarantee that every `userId` is real;
`onDelete: Cascade` is the **lifecycle** rule that erases a user's data on deletion.

**Json shapes are validated in app code, not the DB.** Enum-like fields
(`dietary`, `timeBudget`) are `String?` validated by Zod; `steps`/`excludedIngredients` are `Json?`
parsed by Zod on read into real arrays.

**Favorite status is private recipe metadata.** `Recipe.isFavorite` is a required Boolean,
initialized to `false` in every creation path. Prisma Next does not reliably emit a `false`
literal default, so the contract intentionally has no database default; its migration backfills
existing recipes before making the column non-null.

## Hard Principles

- owner-scoped reads/writes filter by `userId` **inside** the model query, so a foreign id
  returns nothing rather than another user's row — this is the security boundary, a separate
  job from the FK
- app entities declare a real `User` FK with `onDelete: Cascade` alongside their `userId`
  (integrity + lifecycle); app-to-app relations also use a real `@relation` FK
- a child reached only via its parent has no `userId` — ownership is the parent's job, and
  the cascade reaches it through the parent
- `Json` columns are parsed/validated with a Zod schema at the server boundary

## Notes

- On `prisma-next@0.12`, the parent back-reference (`Recipe.ingredients`) was **not**
  auto-derived from the child `@relation`; it needs an explicit `ingredients RecipeIngredient[]`
  line in the contract for `.include('ingredients')` to typecheck. The same applies to the
  `User` list back-references `recipes Recipe[]` and `inventoryItems InventoryItem[]`, which
  are declared explicitly. The FK itself lives on the owned-entity side, so the *cascade does
  not need a User-side back-reference* (`Session`/`Account` cascade with none); the list
  back-refs exist only for traversal.
- The **optional 1:1 back-reference** `preferences UserPreferences?` on `User` is **not
  supported** by the SQL PSL provider (`PSL_UNSUPPORTED_FIELD_TYPE` on emit), so it is
  omitted. The FK + cascade on the `UserPreferences` side is unaffected.
- Adding the FK **validates existing rows** on `bun run db:update`: an orphan `userId` (one
  pointing at no `User`) fails the apply until cleaned up. The corollary for tests — a DB
  test that inserts an owned row must create the owning `User` first, or the FK rejects it.
- Remote functions (`src/lib/remote-functions/`) became the live client↔server CRUD path for
  inventory and preferences in the same iteration.

## Open Change Points

- A canonical `Ingredient` catalog (autocomplete, recipe↔inventory matching) is deferred.
- The FK cascade cleans up app *data* only. Data with **external** side effects on deletion
  (blob storage, audit trail, third-party resources) would need a Better Auth `beforeDelete`
  hook — none exist today, so the cascade covers everything.
