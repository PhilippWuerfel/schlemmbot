# ADR 0005: Recipe ingredient/step storage and the app-entity ownership convention

## Status

Accepted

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

**Ownership convention.** App-owned entities (`Recipe`, `InventoryItem`,
`UserPreferences`) carry a **plain `userId String` column — not** a foreign key to `User`.
This matches the pre-existing `Recipe.userId` convention; only Better-Auth-owned tables
(`Session`, `Account`) FK into `User`. **App-to-app** parent/child links use a real
`@relation` FK (`RecipeIngredient → Recipe`). A child like `RecipeIngredient` carries **no**
`userId` — it is owned *transitively* through its parent, so ownership is enforced at the
parent's query boundary.

**Json shapes are validated in app code, not the DB.** Enum-like fields
(`dietary`, `timeBudget`) are `String?` validated by Zod; `steps`/`allergies` are `Json?`
parsed by Zod on read into real arrays.

## Hard Principles

- owner-scoped reads/writes filter by `userId` **inside** the model query, so a foreign id
  returns nothing rather than another user's row
- app entities use a plain `userId`; app-to-app relations use a real `@relation` FK
- a child reached only via its parent has no `userId` — ownership is the parent's job
- `Json` columns are parsed/validated with a Zod schema at the server boundary

## Notes

- On `prisma-next@0.12`, the parent back-reference (`Recipe.ingredients`) was **not**
  auto-derived from the child `@relation`; it needs an explicit `ingredients RecipeIngredient[]`
  line in the contract for `.include('ingredients')` to typecheck.
- Remote functions (`src/lib/remote-functions/`) became the live client↔server CRUD path for
  inventory and preferences in the same iteration.

## Open Change Points

- A canonical `Ingredient` catalog (autocomplete, recipe↔inventory matching) is deferred.
- A real `User` FK + `onDelete` cascade from app entities is deferred until account deletion
  is built (revisit the plain-`userId` convention then).
