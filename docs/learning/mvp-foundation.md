# Learning notes — MVP data models + UX foundation

Companion to [`../plans/2026-06-04-mvp-data-models-and-ux-foundation.md`](../plans/2026-06-04-mvp-data-models-and-ux-foundation.md).
Teaching content lives here (not in code comments) for an end-of-build walkthrough.
Each section: **why** the design is what it is, the Django→SvelteKit analogy, and open
questions worth discussing.

---

## Phase 1 — The contract (`contract.prisma`)

**Why a separate emit + update step?** `contract.prisma` is the *source of truth*. `bun run
contract:emit` regenerates the TypeScript types (`contract.d.ts`/`.json`) from it; `bun run
db:update` applies the diff to the actual Postgres DB. Two steps = Django's `makemigrations`
(diff the schema) then `migrate` (apply it).

**The back-reference gotcha.** I added `RecipeIngredient` with a `recipe Recipe @relation(...)`
(the child→parent FK). I *expected* Prisma Next to auto-derive the parent→child side so
`.include('ingredients')` would work. It did **not** — after the first emit, `Recipe.relations`
was `Record<string, never>`. I had to add an explicit `ingredients RecipeIngredient[]` line to
`Recipe` and re-emit. Django auto-creates the reverse accessor (`recipe.ingredient_set`); here
the back-reference is opt-in.
- **Open Q:** is this version-specific (prisma-next 0.12), or the intended design? Worth noting
  in the ADR so the next relation we add follows the right pattern.

**Ownership convention.** App entities (`Recipe`, `InventoryItem`, `UserPreferences`) carry a
plain `userId String` — *not* a FK to `User`. Only Better-Auth-owned tables and app-to-app
links (`RecipeIngredient → Recipe`) use a real `@relation` FK. `RecipeIngredient` has no
`userId`: it's owned *transitively* through its `Recipe`, like a Django child model you only
reach via the parent's queryset.

**`temporal.updatedAt()` vs `DateTime @default(now())`.** The app tables use
`temporal.updatedAt()` (auto-bumps on write). Better-Auth tables use plain `DateTime` because
Better Auth manages those timestamps itself.

---

## Phase 2 — Zod schemas + DTOs

**Two kinds of "types".**
- **DTOs** (`src/lib/<feature>/types.ts`) = the plain shapes a loader hands to a `.svelte`
  file. They live outside `src/lib/server/` so components can import them without pulling in
  server code.
- **Zod schemas** (`src/lib/schemas/`) = *runtime* validators. Used for (a) validating form
  input, and (b) parsing `Json` columns on read so the app sees `string[]`, not `unknown`.

**One schema, two consumers.** `inventoryItemInput` validates both the client form and the
server `command(...)` handler — a single source of truth. (Django analogy: a DRF serializer
used for both input validation and the form.)

**Why enum-like fields are `String` + Zod, not a DB enum.** `dietary`/`timeBudget` are
`String?` columns validated by `z.enum([...])` app-side. Cheaper to evolve than a DB enum
migration.

---

## Phase 3 — Server model modules

**Where ORM queries live.** Every contract model gets one file under `src/lib/server/models/`.
Routes and remote functions call these — never `db.orm` inline. Django analogy: the model's
`objects` manager / custom querysets, except we centralize here instead of in views.

**Owner check goes IN the WHERE clause.** `getRecipeForUser` filters by both `id` AND `userId`.
A wrong-user id returns `null`, never another user's row — there's no separate "is this mine?"
check to forget. (Django: `Recipe.objects.filter(id=pk, user=request.user).first()`.)

**API surprise: `.update()`/`.delete()` return a single row | null, not an array.** The skill
examples read like they might return arrays; on this version, `.where(...).select(...).update()`
returns one row (or `null` if nothing matched). I used that to make `updateForUser` return
`Dto | null` and `deleteForUser` return a boolean.
- **Open Q:** what happens if a `.update()` matches multiple rows — does it still return one?
  (Not a case we hit, since we always scope by a unique id.)

**Upsert by non-PK unique.** For `UserPreferences` I did an explicit get-then-create-or-update
instead of `.upsert(...)`, because the upsert example keyed off the create branch's shape and I
wasn't sure it'd target the `userId` unique rather than the PK. Worth revisiting if `.upsert()`
supports a where-target.

---

## Phase 4 — Seed

**Why seed ingredients/steps at all?** Recipes are read-only this iteration (they'll be
AI-generated later), so the detail view has nothing to show unless the seed provides it.

**Idempotency pattern.** Delete-then-create on fixed ids. Deleting a `Recipe` cascades to its
`RecipeIngredient` rows (`onDelete: Cascade`), so re-running the seed is clean.

---

## Phase 5 — Navigation shell

**Route groups `(app)` / `(auth)`.** A parenthesized folder groups routes *without* adding to
the URL. So `(app)/recipes/+page.svelte` serves `/recipes`, not `/app/recipes`. Used to give a
set of routes a shared layout + guard without a URL prefix.

**`+layout.server.ts` as the one guard.** It runs for *every* child route in the group — the
SvelteKit `LoginRequiredMixin`. After it runs, children know `locals.user` exists, so
`recipes/+page.server.ts` dropped its own `if (!locals.user)`. The guard handles *auth*; the
model still handles *ownership*.
- **Note:** the child loader uses `locals.user!.id` (non-null assertion) because the guard
  guarantees it, but the type system doesn't know that across the layout/page boundary.

**`+layout.server.ts` vs `+layout.ts`.** `.server.ts` runs only on the server (can touch
session, DB, secrets). Plain `.ts` runs on both server and client — only for non-protected data.

**Active-tab state without `$effect`.** Derive it from the URL: `page.url.pathname` from
`$app/state` (NOT the legacy `$app/stores`). No reactive side-effect needed — the active tab is
a pure function of the current path.
- **Django analogy:** like `request.resolver_match.url_name` to highlight the current nav item,
  but reactive.

**Mobile-first responsive.** Write the mobile layout with *unprefixed* Tailwind utilities, then
scale up with `md:`. The shell shows a bottom tab bar on mobile (`flex md:hidden`) and a sidebar
on `md+` (`hidden md:flex`). One nav-items array, two presentations.

- **Open Q:** the bottom bar uses `pb-[env(safe-area-inset-bottom)]` for iOS notch safe area —
  worth verifying on a real device later.
