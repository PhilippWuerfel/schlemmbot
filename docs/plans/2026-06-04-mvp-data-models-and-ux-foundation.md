# schlemmbot — MVP data models + UX foundation

**Status:** ✅ Done (2026-06-04) — all 11 phases shipped on branch `mvp-foundation`,
verified in-browser (375px + 1280px) and with unit + DB tests. Learning notes:
[`../learning/mvp-foundation.md`](../learning/mvp-foundation.md). First feature plan after
[`archive/2026-06-04-agent-setup-and-foundation.md`](./archive/2026-06-04-agent-setup-and-foundation.md)
(which made the agent setup truthful and gave us a real logged-in user).

**Date:** 2026-06-04

**Goal:** deliver the roadmap's **Current Priority** — the *v1 (MVP) target*:

1. **Basic db models**: expand `Recipe`, add `UserPreferences`, add `InventoryItem`.
2. **MVP UX foundation**: the responsive **4-tab shell** (Recipes / Inventory / Cook / User)
   with each tab's first real screen.

We design the models with one eye on the **Near-Term** roadmap (AI generation,
substitution, shopping lists) so we don't paint ourselves into a corner — but we
**build** only the Current Priority. See [`../product/roadmap.md`](../product/roadmap.md).

---

## Audience & how to read this

The owner is a **Python/Django developer learning Svelte + SvelteKit**. Every phase
states **why** before **how**, and calls out the SvelteKit/Prisma Next concept being
learned with a Django analogy where one helps. Hybrid build, same legend as last plan:

- 🤖 = Claude does it (mechanical / config / intricate scaffolding / the *first* example of a pattern)
- 🙋 = owner does it (the learning reps — Svelte/SvelteKit; or "run it and observe")

Once you've done a pattern once, Claude takes over the repetition in that increment.

---

## Mental model — the data flow you're building

Everything in this app obeys one flow (the non-negotiable invariant from
[`../architecture.md`](../architecture.md)). Keep this picture in your head:

```txt
Browser (.svelte)
  → server boundary        ← loader (+page.server.ts) | form action | remote function
    → resolve session      ← Better Auth (locals.user, set in hooks.server.ts)
    → owner check          ← "does this row belong to locals.user?"
    → model module         ← src/lib/server/models/<name>.ts  (the only place ORM queries live)
      → Prisma Next (db.orm)
        → Postgres / prisma dev
```

**Django analogies** (lossy but useful):

| Django | schlemmbot |
|---|---|
| `models.py` | `src/prisma/contract.prisma` (the schema *source of truth*) + `bun run db:update` (≈ `makemigrations` + `migrate`) |
| A model's `objects` manager / querysets | `src/lib/server/models/<name>.ts` (we centralize queries here, not in views) |
| A view that returns a template context | `+page.server.ts` `load` returning `data` |
| `LoginRequiredMixin` on a base view | `(app)/+layout.server.ts` guard that protects every tab |
| A form-POST view that redirects (PRG) | SvelteKit **form action** (submit-and-navigate) — what auth uses |
| A DRF action you call with typed args | SvelteKit **remote function** (submit-and-stay) — what inventory CRUD uses |
| `request.user` | `locals.user` (populated once in `hooks.server.ts`) |

The single most important rule: **`.svelte` files never touch `db`**. Protected reads
and writes always cross a server boundary first. See
[`../agent-rules/sveltekit-boundaries.md`](../agent-rules/sveltekit-boundaries.md).

---

## Decisions locked (2026-06-04 session)

| # | Decision | Consequence |
|---|----------|-------------|
| 1 | **Recipe storage = hybrid**: ingredients as a related `RecipeIngredient` table; steps as a `Json` column | Ingredients stay queryable (future inventory-matching / shopping lists / autocomplete); steps are right-sized ordered text. You learn *both* a Prisma Next relation and a JSON column. |
| 2 | **Inventory = free-text `name`** (no canonical ingredient catalog yet) | Simplest CRUD foundation; autocomplete later derives from existing names. A shared `Ingredient` catalog is a tracked near-term evolution. |
| 3 | **Nav shell = bottom tabs on mobile, sidebar on `md+`** | Mobile-first per [`responsive-ui.md`](../agent-rules/responsive-ui.md); the breakpoint divergence is itself a good Svelte learning rep. |
| 4 | **Recipes are read-only this iteration** (browse + detail over seeded data) | Manual recipe create/edit is deferred — recipes will be born from **AI generation** (near-term). Inventory is the only full-CRUD surface this round. |
| 5 | **Inventory CRUD via SvelteKit remote functions** (submit-and-stay) | This is the *first* remote-functions feature, per [`remote-functions.md`](../agent-rules/remote-functions.md). Auth stays on form actions (submit-and-navigate). You learn the contrast first-hand. |
| 6 | **Preferences fields = dietary, excluded ingredients, household size, time budget** | Exactly the near-term list. `excludedIngredients` is a list → stored as `Json` (no scalar lists in Prisma Next SQL). |
| 7 | **Validation = Zod**, introduced here | [`frontend-architecture.md`](../agent-rules/frontend-architecture.md) names Zod as the planned lib. One schema, shared by client form and server handler. |
| 8 | **Cook tab = placeholder this iteration** | AI generation / cooking companion is **near-term**, not Current Priority. We ship the tab so the shell is complete; the AI lands in its own plan. |

**Ownership convention (observed + extended):** the existing `Recipe.userId` is a *plain
`String` column*, **not** a foreign key to `User` (only the Better-Auth-owned `Session`/
`Account` tables FK into `User`). We follow that convention: app-owned entities
(`Recipe`, `InventoryItem`, `UserPreferences`) carry a plain `userId`; **app-to-app**
parent/child links (`RecipeIngredient → Recipe`) use a real `@relation` FK. `RecipeIngredient`
has **no** `userId` — it's owned *transitively* through its `Recipe`, so we enforce ownership
at the recipe boundary (like a Django child model you only ever reach via the parent's
queryset). This matches [`database.md`](../agent-rules/database.md)'s "explicit `userId` on
owned entities" while not inventing a new User-FK pattern the codebase doesn't already use.

---

## Scope of this iteration

**In:**
- 3 model groups (Recipe additions, `UserPreferences`, `InventoryItem`) + emit + migrate + seed
- Server model modules + shared DTOs + Zod schemas
- Responsive 4-tab shell with a single group-level auth guard
- Recipes: searchable/scrollable list + read-only detail view
- Inventory: full CRUD via remote functions
- User: preferences form + account (password change + logout)
- Cook: placeholder
- Tests for the protected paths + a docs sync

**Out (tracked in *Deferred* below):** AI/cooking companion, manual recipe CRUD, canonical
ingredient catalog, server-side recipe search, localization, recipe images, shopping lists,
meal planning, per-recipe conversation/substitution.

---

## Phase 1 — Data models (the contract)

> Concept: **the contract is the source of truth.** You edit `contract.prisma`, run
> `contract:emit` (regenerates types), then `db:update` (applies to your DB). That two-step
> is Prisma Next's `makemigrations` + `migrate`. Skills:
> [`prisma-next-contract`](../../.agents/skills/prisma-next-contract/SKILL.md),
> [`prisma-next-migrations`](../../.agents/skills/prisma-next-migrations/SKILL.md).
> Rule: [`database.md`](../agent-rules/database.md).

### 1A — Recipe: add `steps` + the ingredients relation 🤖

**Why:** the detail view needs ingredients and steps; per decision #1 ingredients are
relational, steps are JSON.

**Do (🤖):** in `src/prisma/contract.prisma`, add `steps Json?` to `Recipe` and add the child:

```prisma
model Recipe {
  // ...existing fields unchanged...
  steps       Json?            // string[]  e.g. ["Chop onions", "Sauté 5 min", ...]
  // ingredients back-reference: per the prisma-next-contract skill the parent side
  // may be auto-derived from the child @relation — confirm at emit (see Verify).
}

model RecipeIngredient {
  id        String  @id
  recipeId  String
  recipe    Recipe  @relation(fields: [recipeId], references: [id], onDelete: Cascade)
  name      String                       // "red lentils"
  amount    Float?                       // 200
  unit      String?                      // "g", "ml", "EL"
  position  Int     @default(0)          // display order

  @@index([recipeId])
}
```

`onDelete: Cascade` → deleting a recipe deletes its ingredient rows.

### 1B — `UserPreferences` (1:1 with the user) 🤖

**Why:** decision #6. One preferences row per user, found by `userId`.

```prisma
model UserPreferences {
  id            String   @id
  userId        String   @unique          // plain column, our ownership convention
  dietary       String?                   // "omnivore" | "vegetarian" | "vegan" (validated app-side)
  excludedIngredients Json?               // string[]; null treated as []
  householdSize Int?
  timeBudget    String?                   // "quick" | "normal" | "extended"
  createdAt     DateTime @default(now())
  updatedAt     temporal.updatedAt()
}
```

`@unique` on `userId` enforces the one-to-one. We keep the enum-like fields as `String`
and validate the allowed values **app-side with Zod** (Phase 2) — cheaper to evolve than a
DB enum, and consistent with "lists/shapes validated in app code".

### 1C — `InventoryItem` 🤖

**Why:** decision #2. Flat, free-text, owner-scoped.

```prisma
model InventoryItem {
  id        String   @id
  userId    String                        // plain column, our ownership convention
  name      String                        // "tomatoes"
  quantity  Float?
  unit      String?                       // "g", "Stück", "EL"
  createdAt DateTime @default(now())
  updatedAt temporal.updatedAt()

  @@index([userId])
}
```

### 1D — Emit + apply 🙋 *(the contract→DB loop you'll repeat for every model change)*

**Do (🙋):**
```bash
bun run contract:emit          # regenerate contract.json + contract.d.ts (≈ makemigrations' schema diff)
bun run db:update              # apply to your prisma dev / Docker DB (≈ migrate). Inspect the plan.
```
Read the printed plan — it lists each operation's class (additive/widening/destructive),
exactly like reading a Django migration before running it.

**Verify:**
- `bun run check` is green (types regenerated, nothing references a missing field).
- Confirm how the **parent back-reference** resolved: if `.include('ingredients')` later
  typechecks, the auto-derived back-reference works; if emit complains, add an explicit
  `ingredients RecipeIngredient[]` line to `Recipe` and re-emit. *(Note the outcome in the PR
  so the next model follows the right pattern.)*

> **Ask-First gate:** adding these models is a contract change. This phase *is* the agreed
> change (decisions #1–#6) — no further pause needed. But if emit forces a shape change you
> didn't expect, stop and flag it before `db:update`.

---

## Phase 2 — Shared DTOs + Zod validation schemas 🤖 *(you read them)*

> Concept: **two kinds of "types".** (a) **DTOs** = the plain shapes a loader returns to a
> `.svelte` file — they live in `src/lib/<feature>/types.ts` so components never import server
> code. (b) **Zod schemas** = runtime validators for input + for parsing `Json` columns —
> one schema shared by the client form and the server handler. Rule:
> [`frontend-architecture.md`](../agent-rules/frontend-architecture.md) §Forms.

**Do (🤖):**

1. `bun add zod` *(decision #7 — Bun only, never npm)*.
2. `src/lib/schemas/recipe.ts` — `recipeStepsSchema` (`z.array(z.string())`) and an
   `ingredientSchema` (`{ name, amount?, unit?, position }`). Used to **parse `steps` Json on
   read** so the rest of the app sees a real `string[]`, not `unknown`.
3. `src/lib/schemas/inventory.ts` — `inventoryItemInput` (`{ name: required, quantity?, unit? }`).
4. `src/lib/schemas/preferences.ts` — `preferencesInput` with `z.enum([...])` for `dietary`
   and `timeBudget`, `excludedIngredients: z.array(z.string())`, `householdSize: z.number().int().min(1).max(12).optional()`.
5. `src/lib/recipes/types.ts` — keep `RecipeListItem`; add `RecipeDetail` (list fields +
   `ingredients: Ingredient[]` + `steps: string[]`).
6. `src/lib/inventory/types.ts` and `src/lib/preferences/types.ts` — DTOs for those features.

**Verify:** `bun run check` green; no `.svelte` file imports anything under `src/lib/server/`.

---

## Phase 3 — Server model modules 🤖 *(you read; this is where ORM queries live)*

> Concept: every contract model gets **one** file under `src/lib/server/models/` holding its
> queries with the owner filter baked in. Routes/remote-functions call these — never `db.orm`
> inline. Skill: [`prisma-next-queries`](../../.agents/skills/prisma-next-queries/SKILL.md)
> (read `postgres.md` for the exact lane). Rule: [`database.md`](../agent-rules/database.md).

**Do (🤖):**

- **`models/recipe.ts`** — keep `listRecipesForUser`. Add:
  ```ts
  // owner-scoped detail with eager-loaded ingredients; parse steps Json into string[]
  export async function getRecipeForUser(userId: string, recipeId: string): Promise<RecipeDetail | null> {
    const recipe = await db.orm.Recipe
      .where((r) => r.id.eq(recipeId).and(r.userId.eq(userId)))   // owner check IN the query
      .include('ingredients')                                      // confirm relation name at impl
      .first();
    if (!recipe) return null;
    return { ...recipe, steps: recipeStepsSchema.parse(recipe.steps ?? []) };
  }
  ```
  The owner check lives *in the WHERE clause* — a wrong-user id simply returns `null`, never
  another user's row. (Django: `Recipe.objects.filter(id=pk, user=request.user).first()`.)
- **`models/inventory.ts`** — `listForUser(userId)`, `createForUser(userId, input)`,
  `updateForUser(userId, id, patch)`, `deleteForUser(userId, id)`. Every query is filtered by
  `userId`; **create generates the id** (`crypto.randomUUID()`) to match the repo's
  app-supplied-id convention (existing `Recipe.id` has no DB default). Update/delete must
  match **both** `id` and `userId` so one user can't mutate another's row.
- **`models/userPreferences.ts`** — `getForUser(userId)` and `upsertForUser(userId, input)`.

**Verify:** unit-callable in isolation; `bun run check` green. (Behavioral tests in Phase 9.)

---

## Phase 4 — Seed content so the detail view has something to show 🤖 → 🙋

**Why:** Recipes are read-only this iteration, so they must come from the seed. The current
`scripts/seed-recipes.mjs` seeds 5 recipes with **no** ingredients/steps — the detail view
would be empty.

**Do (🤖):** extend the seed: for each demo recipe add a `steps` array and a handful of
`RecipeIngredient` rows (delete-then-create on fixed ids, matching the existing idempotent
pattern). Optionally seed a few `InventoryItem` rows + a default `UserPreferences` for the
demo user so every tab has content on first login. Borrow realistic content from
`../planetary-health-diet/data/base-recipes.json` (inspiration only — schlemmbot's shapes win).

**Do (🙋):**
```bash
bun run db:seed
```

**Verify:** log in as the seeded demo account (`demo@schlemmbot.test`) and confirm rows exist
(via the app after Phase 6, or a quick `db.orm` read).

---

## Phase 5 — The navigation shell (UX foundation) 🙋 *(the big Svelte rep)* + 🤖 scaffold

> Concept: **route groups + a layout guard.** A folder in parens like `(app)` groups routes
> **without** adding to the URL. A `+layout.server.ts` in that folder runs for *every* child
> route — the perfect place for one auth guard (your `LoginRequiredMixin`). A `+layout.svelte`
> there wraps every child page in shared chrome (the tab nav). Rules:
> [`frontend-architecture.md`](../agent-rules/frontend-architecture.md),
> [`responsive-ui.md`](../agent-rules/responsive-ui.md),
> [`ui-composition.md`](../agent-rules/ui-composition.md).

### 5A — Route restructure 🤖

Move the recipes list out of the root and into an authenticated group:

```txt
src/routes/
  +page.server.ts            → redirect "/" to "/recipes"
  (auth)/                    ← already exists: login, register (no shell)
  (app)/
    +layout.server.ts        ← ONE guard: redirect to /login if !locals.user; return safe user DTO
    +layout.svelte           ← the tab shell (nav + {@render children()})
    recipes/+page.server.ts  ← (was the old root load)
    recipes/+page.svelte
    recipes/[id]/...         ← detail (Phase 6)
    inventory/+page.svelte   ← (Phase 7)
    cook/+page.svelte        ← placeholder (Phase 8)
    user/+page.server.ts     ← (Phase 8)
    user/+page.svelte
```

The group guard (🤖 writes this once; it replaces the per-route check in the old root loader):

```ts
// src/routes/(app)/+layout.server.ts
import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
  if (!locals.user) throw redirect(303, '/login');
  // only pass what the UI needs — never the whole session object
  return { user: { id: locals.user.id, name: locals.user.name, email: locals.user.email } };
};
```

Now `recipes/+page.server.ts` no longer needs its own `if (!locals.user)` — the group already
guaranteed a user. (It still passes `locals.user.id` to the model; the guard handles *auth*,
the model handles *ownership*.)

### 5B — The responsive tab nav 🙋 *(learn: `$app/state`, `$derived`, snippets, mobile-first Tailwind)*

**Why:** decision #3. Bottom tab bar on mobile, sidebar on `md+`. This is the richest Svelte
rep in the plan, so it's yours; Claude pairs/reviews.

**Build a `NavShell` used by `(app)/+layout.svelte`.** Key pieces to learn:

- A single nav config array (label, `href`, `@lucide/svelte` icon — the lib is already a dep).
- **Active state without `$effect`**: derive it from the current URL.
  ```svelte
  <script lang="ts">
    import { page } from '$app/state';                 // NOT $app/stores (legacy)
    const isActive = (href: string) =>
      page.url.pathname === href || page.url.pathname.startsWith(href + '/');
  </script>
  ```
- **Mobile-first responsive** (write the mobile layout unprefixed, scale up with `md:`):
  ```svelte
  <!-- bottom bar: mobile only -->
  <nav class="fixed inset-x-0 bottom-0 flex md:hidden pb-[env(safe-area-inset-bottom)] border-t">
    <!-- 4 items, each h-11 min-w-11 (44px touch target) -->
  </nav>
  <!-- sidebar: md and up -->
  <aside class="hidden md:flex md:flex-col md:w-56 md:border-r">
    <!-- same 4 items, vertical -->
  </aside>
  ```
- One source of truth for the items, two presentations (compose, don't duplicate the list).

**Verify (per [`responsive-ui.md`](../agent-rules/responsive-ui.md) Done Criteria):**
resize to ~375px and ~1280px — no horizontal scroll, nav reachable, 44px targets, visible
focus ring, keyboard-tabbable. The `.agents/skills/playwright-cli` skill can snapshot both
viewports if you want proof in the PR.

---

## Phase 6 — Recipes tab: list + read-only detail 🙋 *(learn: `$state`/`$derived`, dynamic routes)*

> Concept: **client-side derived filtering** (`$state` query → `$derived` filtered list) and a
> **dynamic route** `[id]`. Search is client-side over the loaded list this iteration (small
> seeded data, instant, zero round-trips); server-side search is a tracked near-term scaling step.

### 6A — List 🙋
- `(app)/recipes/+page.svelte`: a search `<Input type="search">` bound to `let q = $state('')`,
  and `const filtered = $derived(data.recipes.filter(r => r.title.toLowerCase().includes(q.toLowerCase())))`.
  Render `filtered` as a scrollable grid of `RecipeCard`, each a link to `/recipes/{id}`.
- **Fix `RecipeCard.svelte`** — it currently renders placeholder text ("Card Description",
  "Card Content"). Show the real `summary`, `servings`, `prepMinutes`, `category`; truncate long
  titles (`min-w-0` / `break-words` to avoid the #1 mobile-overflow bug). Refactor its legacy
  `.js` index import while you're in there (golden rule: refactor-on-touch).

### 6B — Detail 🙋
- `(app)/recipes/[id]/+page.server.ts`: `load` calls `getRecipeForUser(locals.user.id, params.id)`;
  if `null` → `error(404)`. (Owner check already lives in the model query.)
- `(app)/recipes/[id]/+page.svelte`: render title, summary, servings/prep/category meta, the
  ingredient list, and **numbered** steps. Read-only.

**Verify:** list filters as you type; clicking a card opens its detail; a recipe id that isn't
yours returns 404, not someone else's recipe.

---

## Phase 7 — Inventory tab: full CRUD via remote functions 🤖 first + 🙋 the rest

> Concept: **remote functions = submit-and-stay.** Unlike auth's form actions (which redirect),
> inventory edits happen in place, so they go through remote functions you call *directly* from
> the component like a typed async function — SvelteKit ships the request for you. Rule:
> [`remote-functions.md`](../agent-rules/remote-functions.md). Boundary recap:
> [`sveltekit-boundaries.md`](../agent-rules/sveltekit-boundaries.md).

### 7A — Enable the feature 🤖
Remote functions are an **experimental** SvelteKit feature — turn it on in `svelte.config.js`:
```js
kit: { experimental: { remoteFunctions: true } }
```
*(Confirm the exact flag name against the installed `@sveltejs/kit` version — it's experimental
and the surface can move. If `await` is used at the top level of a component, also enable
`compilerOptions.experimental.async`.)*

### 7B — The remote module 🤖 writes the template, 🙋 writes siblings
`src/lib/remote-functions/inventory.remote.ts` — **thin handlers**: validate → session →
owner → model. Claude writes `listInventory` + `addInventoryItem` as the pattern; you write
`updateInventoryItem` + `deleteInventoryItem` by analogy (the learning rep):

```ts
import { query, command, getRequestEvent } from '$app/server';
import { error } from '@sveltejs/kit';
import { inventoryItemInput } from '$lib/schemas/inventory';
import * as inventory from '$lib/server/models/inventory';

function requireUser() {
  const { locals } = getRequestEvent();          // populated by hooks.server.ts
  if (!locals.user) error(401, 'Not signed in'); // server-side enforcement (golden rule)
  return locals.user;
}

export const listInventory = query(() => inventory.listForUser(requireUser().id));

export const addInventoryItem = command(inventoryItemInput, (input) =>
  inventory.createForUser(requireUser().id, input)   // model generates the id, scopes to user
);
```

Notes that matter for the learner:
- `command(schema, fn)` validates input with the **same Zod schema** the form uses — one
  source of truth (decision #7). `query(fn)` is for reads.
- Owner scoping is *enforced in the model* (`...ForUser(userId, ...)`), so a forged id can't
  reach another user's rows. The handler stays thin.

### 7C — The screen 🙋
`(app)/inventory/+page.svelte`: an add form (name / quantity / unit, with real `<Label>`s and
`inputmode="decimal"` on quantity), the list, inline or `Sheet`-based edit, and delete. Call the
remote functions directly (`await addInventoryItem({ ... })`, then refresh the list). Use a
shadcn `Sheet` (bottom-anchored) rather than `Dialog` for the mobile edit form
([`responsive-ui.md`](../agent-rules/responsive-ui.md)). Pull any missing shadcn primitives with
`bunx shadcn-svelte add <name>` (skill: [`shadcn-svelte`](../../.agents/skills/shadcn-svelte/SKILL.md)).

**Verify:** add → appears; edit → persists; delete → removes; reload → state survives (it's in
the DB). Logged-out access to the tab redirects (the group guard).

---

## Phase 8 — User tab: preferences + account 🙋

> Concept: a second remote-function CRUD surface (preferences = submit-and-stay) plus calling
> **Better Auth server APIs** for account actions. Rule: [`auth-security.md`](../agent-rules/auth-security.md),
> ADR [`0004-better-auth-authentication.md`](../decisions/0004-better-auth-authentication.md).

**Do:**
- `(app)/user/+page.server.ts`: load `getForUser(locals.user.id)` preferences + the user DTO.
- `src/lib/remote-functions/preferences.remote.ts`: `savePreferences` (`command(preferencesInput, …)`)
  → `upsertForUser`. Same thin pattern as inventory.
- `(app)/user/+page.svelte`:
  - **Preferences form**: dietary (`Select`), excluded ingredients (chip/tag input → `string[]`,
    labelled **Things I avoid** in English and **Was ich meide** in German),
    household size (`Input type="number"`), time budget (`Select`). Submit-and-stay → `savePreferences`.
  - **Account**: show email; **change password** via Better Auth (`auth.api.changePassword`,
    server-side — a form action or a small remote command). Email change is optional this round.
  - **Log out**: move the existing logout action here (it currently lives on the old root page).

**Verify:** save preferences → reload shows them; change password → can log in with the new one;
log out → redirected to `/login`.

---

## Phase 9 — Cook tab: placeholder 🤖

**Why:** decision #8 — the AI cooking companion is near-term, not now; but the shell needs all
four tabs.

**Do (🤖):** `(app)/cook/+page.svelte` — a friendly empty state describing what's coming
(AI recipe generation from inventory/season/budget/intent). No AI, no server code. Uses the
shell like every other tab.

**Verify:** the Cook tab renders and is reachable from the nav on both viewports.

---

## Phase 10 — Tests for the protected paths 🙋 + 🤖

> Rule: [`testing.md`](../agent-rules/testing.md) + golden rule "at least one unauthenticated
> or wrong-session scenario for protected features." Template already in the repo:
> `src/routes/recipes-guard.test.ts` (uses `mock.module` to stub auth + model). Run only what's
> relevant: `bun test <pattern>`.

**Do:**
- **Adapt** `recipes-guard.test.ts` → test the new `(app)/+layout.server.ts` guard (redirect
  when `locals.user` is null; passes the user DTO when present).
- **Recipe detail**: a wrong/foreign `id` returns `null` from `getRecipeForUser` → 404 (not
  another user's recipe).
- **Inventory remote functions**: unauthenticated → `error(401)`; a `*ForUser` update/delete
  scoped to a different `userId` affects zero rows. (Mock the model or test the model's
  owner-filter directly with `bun test prisma-next` / `bun run test:db`.)

**Verify:** the new tests pass; they fail if you remove the guard or the owner filter (prove
they're real, per [`agent-behavior.md`](../agent-rules/agent-behavior.md) §4).

---

## Phase 11 — Docs sync 🤖

> Rule: [`documentation-governance.md`](../agent-rules/documentation-governance.md) — update
> docs/ADRs in the *same* change when contracts change. Then `bun run docs:check`.

**Do:**
- `../architecture.md` §Server Code Layout: add `models/inventory.ts`, `models/userPreferences.ts`,
  and the `src/lib/remote-functions/` directory (now real, not aspirational).
- **ADR 0005 (proposed): "Recipe ingredient/step storage — hybrid relational + JSON"** — record
  decision #1 and the ownership convention (plain `userId` vs app-to-app FK) so it's traceable.
  *(Ask first if a lighter touch — a note in `database.md` — is preferred over a new ADR.)*
- `../agent-workflows/deferred-rules.md`: remote functions graduate from "planned" to "live for
  inventory/preferences"; add tracked rows for the items in *Deferred* below.
- **Pre-existing dangling link noticed:** `AGENTS.md`'s "Adoption plan" link points at
  `docs/plans/2026-06-04-agent-setup-and-foundation.md`, which the last commit moved to
  `archive/`. Repoint it (to the archive path, and/or to *this* plan) while we're in the docs.

**Verify:** `bun run docs:check` passes; `bun run check` green; no dangling links.

---

## Done criteria (the whole plan)

1. `bun run check` + relevant `bun test` are green.
2. Logging in as the demo user shows a 4-tab shell that works at ~375px and ~1280px.
3. Recipes: searchable list → read-only detail with ingredients + numbered steps.
4. Inventory: add / edit / delete persists across reloads; logged-out is redirected.
5. User: preferences save and survive reload; password change works; logout works.
6. Cook: placeholder reachable.
7. Every protected read/write is owner-scoped **on the server**, with a test that fails if the
   guard or owner filter is removed.
8. Docs/ADRs reflect the new models + the now-live remote-functions boundary; `docs:check` passes.

---

## Deferred (tracked — not in this iteration)

Aligned with the roadmap's Near-Term / Deferred. None block the MVP foundation.

| Candidate | Why deferred | Where it lands |
|---|---|---|
| AI recipe generation + cooking companion | Near-term; its own plan | Cook tab (placeholder now) |
| Manual recipe CRUD | Recipes come from AI generation | after AI lands |
| Canonical `Ingredient` catalog (autocomplete, recipe↔inventory matching) | MVP uses free-text names | enables shopping lists / autocomplete |
| Server-side recipe search/pagination | Client-side filter is fine for seeded data | when the catalog grows |
| Per-recipe conversation / substitution / portion scaling | Near-term, depends on AI + detail view | recipe detail v2 |
| Localization (en/de) | Near-term | app-wide |
| Recipe images / file storage | Deferred | detail + cards |
| Shopping lists, meal planning | Deferred | needs catalog + meal models |
| User FK from app entities to `User` + `onDelete` cascade | We matched the existing plain-`userId` convention; revisit if account deletion is built | schema consistency pass |

---

## Pointers

`AGENTS.md` (hub) · [`../architecture.md`](../architecture.md) ·
[`../product/roadmap.md`](../product/roadmap.md) ·
[`../agent-rules/README.md`](../agent-rules/README.md) (rule index) ·
[`../agent-rules/database.md`](../agent-rules/database.md) ·
[`../agent-rules/remote-functions.md`](../agent-rules/remote-functions.md) ·
[`../agent-rules/responsive-ui.md`](../agent-rules/responsive-ui.md) ·
[`../decisions/0004-better-auth-authentication.md`](../decisions/0004-better-auth-authentication.md) ·
skills: [`prisma-next-contract`](../../.agents/skills/prisma-next-contract/SKILL.md),
[`prisma-next-queries`](../../.agents/skills/prisma-next-queries/SKILL.md),
[`prisma-next-migrations`](../../.agents/skills/prisma-next-migrations/SKILL.md),
[`shadcn-svelte`](../../.agents/skills/shadcn-svelte/SKILL.md) ·
inspiration (lower priority than schlemmbot's rules): `../planetary-health-diet/`.
```
