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

---

## Phase 6 — Recipes list + detail

**Client-side derived search.** The list uses `let q = $state('')` bound to the search box and
`const filtered = $derived(data.recipes.filter(...))`. No `$effect`, no server round-trip — the
filtered list is a pure function of `q` and the loaded data. Fine for small seeded data;
server-side search is a tracked near-term step. (Django analogy: instead of a queryset filter on
each request, the whole list ships once and JS filters it in the browser.)

**Dynamic route `[id]`.** `recipes/[id]/+page.server.ts` gets `params.id`. The load calls the
owner-scoped model and `throw error(404)` if null — so a recipe that isn't yours is
indistinguishable from one that doesn't exist (no info leak).

**Gotcha: `display:flex` on an `<ol>` removes the number markers.** I first wrote
`<ol class="flex flex-col">` and the "1. 2. 3." disappeared — flex children aren't `list-item`
boxes, and Tailwind's preflight already sets `list-style: none`. Fix: render explicit number
badges (a `<span>` per step) instead of relying on list markers. More control over styling too.

**Dev-server gotcha (not a code issue).** After adding the `[id]` route while `bun run dev` was
already running, the dev server threw `ENOENT … proxy+page.server.ts` from a stale generated
module graph. `bun run check` (which runs `svelte-kit sync`) was green the whole time — it was
purely the *running* server's cache. Fix: restart the dev server (and if needed `rm -rf
.svelte-kit` + resync). Lesson: when routes are added/moved, restart dev rather than trusting HMR.

---

## Phase 7 — Inventory CRUD via remote functions

**Remote functions = submit-and-stay.** Auth uses *form actions* (submit → redirect, the PRG
pattern). Inventory edits happen in place, so they use *remote functions*: you call them from
the component like a typed async function (`await addInventoryItem({...})`) and SvelteKit ships
the request for you. (Django analogy: a form-POST view that redirects vs. a DRF action you call
with typed args from JS and stay on the page.)

**`query` vs `command`.** `query(fn)` is for reads (`listInventory`). `command(schema, fn)` is
for writes and validates its input with the *same Zod schema* the form uses — one source of
truth. Zod v4 implements the "standard schema" interface, so `command(inventoryItemInput, …)`
just works.

**Thin handlers.** Each handler does: `requireUser()` (session via `getRequestEvent().locals`,
`error(401)` if absent) → call the model (which enforces ownership). The owner scoping lives in
the model, so a forged id can't reach another user's rows — the handler stays thin.

**Single-flight mutations.** Each command returns `listInventory().refresh()`. Calling
`.refresh()` *inside* a command makes the refreshed list ride back with the mutation response —
the UI updates without a second round-trip. That's why the page just does `await addInventoryItem(...)`
and the list updates itself.

**Reactive resource in the component.** `const items = listInventory()` returns a
`RemoteResource`: `items.loading` (true before first result / during refresh) and `items.current`
(the data, or undefined). No manual fetch/state wiring.

**TWO experimental flags were needed:**
1. `kit.experimental.remoteFunctions: true` — turns the feature on at all.
2. `compilerOptions.experimental.async: true` — the remote resource resolves asynchronously in
   the template; without this Svelte throws `experimental_async_required` at runtime (it
   compiled and typechecked fine — the failure was only visible in the browser console). Lesson:
   typecheck-green ≠ runtime-green for experimental features; always run the app.

**`{#key editing.id}` to reset a reused form.** The edit `InventoryForm` seeds its fields from
the `item` prop via `$state(...)`. Svelte warns this only captures the *initial* value — true,
and intended. Wrapping the form in `{#key editing.id}` forces a fresh mount per item so the
fields reset correctly. (The `// svelte-ignore state_referenced_locally` marks the seeding as
deliberate.)

- **Open Q:** is returning `listInventory().refresh()` the canonical single-flight pattern, or
  should the client use `addInventoryItem(...).updates(listInventory().withOverride(...))` for
  optimistic UI? Worth comparing when we revisit.

---

## Phase 8 — User tab: preferences + account

**Two server-boundary styles on one page.** Preferences = a *remote command*
(`savePreferences`, submit-and-stay). Account actions (change password, logout) = *form actions*
in `+page.server.ts` (submit-and-navigate / PRG). The page deliberately shows both side by side.

**Preferences load via `+page.server.ts`, save via command.** The initial values come from the
page load (`getForUser`); the save is a remote command (`upsertForUser`). The form is the source
of truth while open, so no list refresh is needed — just a "Saved" confirmation.

**Better Auth from a form action.** `auth.api.changePassword({ body: {currentPassword,
newPassword}, headers: request.headers })` — passing `request.headers` is how Better Auth resolves
*which* session to act on (same idiom as login's `signInEmail`). `signOut` works the same way.

**Bug found via the browser, invisible to typecheck:** `bind:value` on `<Input type="number">`
gives Svelte a **number** (or `null` when empty), not a string. I'd declared `householdSize` as
a string and called `.trim()` on it → `TypeError: $.get(...).trim is not a function` at runtime.
Typecheck was green because the shadcn `Input` value prop is loosely typed. Fix: declare the
state as `number | null` and drop the `.trim()`. (Contrast: the inventory *quantity* field uses
`type="text"` + `inputmode="decimal"`, so it stays a string — that's why it didn't hit this.)
- **Lesson (reinforced):** always run the form in a browser. Two of this plan's real bugs
  (`experimental_async_required`, this one) only surfaced at runtime.

**Excluded ingredients tag input.** Labelled **Things I avoid** in English and **Was ich meide** in
German, this small custom control uses a draft `<Input>` + "Add" button that pushes into a
`string[]` state, each tag a removable `Badge`. Enter in the draft adds without submitting the
outer form (`e.preventDefault()`).

---

## Phase 10 — tests for protected paths

**Three layers, three styles.**
- *Load guards* (layout redirect, detail 404): mock the model with `mock.module`, call the
  `load` directly, assert it throws the right `redirect`/`error`.
- *Remote-function auth*: stub `$app/server` (`query`/`command` unwrap to the raw fn,
  `getRequestEvent` feeds fake `locals`), then assert an unauthenticated call throws `error(401)`
  *before* any model access.
- *Owner isolation*: a real DB-backed test (create rows for two users, assert
  `updateForUser`/`deleteForUser` with a foreign `userId` affect zero rows). Stronger than a
  mock — it exercises the actual WHERE clause.

**Gotcha: `mock.module` leaks across files in one `bun test` run.** The remote test originally
stubbed `$lib/server/models/inventory`; that stub bled into the DB model test (same process),
so `deleteForUser` came back `undefined`. Fix: don't mock the model in the remote test at all —
the 401 throws before the model is touched, so the real model can stay. Lesson: `mock.module` is
process-global and not auto-reset; only mock the Vite-only seams you must (`$app/server`).

**Gotcha: don't close a shared singleton in per-file `afterAll`.** Both the adapter test and the
new model test used the same `db`. Whichever closed it first broke the other ("Postgres client
is closed"). Fix: stop calling `db.close()` per file; bun tears the process down on completion.
(Django analogy: like one `TestCase.tearDown` closing the connection the next test class still
needs — test DB lifecycle is per-run, not per-file.)

---

## Phase 11 — docs sync

**Same-change-set rule.** Per `documentation-governance.md`, contract/boundary changes update
docs in the *same* change: `architecture.md` (new model modules + the real
`src/lib/remote-functions/` dir), a new ADR (0005) recording the storage + ownership decisions,
and the stale `AGENTS.md` plan link. `bun run docs:check` gates link integrity.

**Why an ADR and not just a comment.** The plain-`userId`-vs-FK convention and the hybrid
relational/JSON storage are decisions future models must follow — ADRs are the traceable home
for "why it's this way", so the next person adding a model doesn't reopen the question.

---

# Delete account + User foreign keys

Companion to [`../plans/2026-06-05-account-deletion-and-user-fk.md`](../plans/2026-06-05-account-deletion-and-user-fk.md).
This shipped after the MVP foundation: it turns the ownership *convention* into a DB
*guarantee* and adds a GDPR "Delete account" feature.

## FK vs. a bare id — the upgrade

The MVP gave app rows a plain `userId String`. That is a *convention*: the database has no
idea the column means anything, so nothing stops a `Recipe` row pointing at a user that
doesn't exist. Adding `user User @relation(fields: [userId], references: [id], onDelete:
Cascade)` makes it a *guarantee* — Postgres rejects an orphan `userId` and, on user
deletion, erases the dependent rows for us.

*Django analogy:* this is exactly upgrading `user_id = UUIDField()` to
`user = ForeignKey(User, on_delete=models.CASCADE)`. Same column, but now the schema —
not just our queries — enforces the link.

## Why we keep owner-scoping *and* the FK

It is tempting to think the FK replaces the `where userId` filters. It does not — they do
different jobs, and you want all three:

| Mechanism | Job |
|---|---|
| Owner-scoped query (`where userId`) | **Security** — stops user A reading/writing user B's rows |
| Foreign key | **Integrity** — every `userId` points at a real user |
| `onDelete: Cascade` | **Lifecycle** — deleting a user erases their rows automatically |

The FK never filters a `SELECT` for you; the cascade only fires on `DELETE`. The per-request
security boundary is still the model query. *Django:* you keep
`Recipe.objects.filter(user=request.user)` everywhere even though the `ForeignKey` exists —
filtering is per-query, the FK is structural.

## Cascade vs. an app-level delete loop

We delete app data by *deleting the user row* and letting Postgres cascade
`User → Recipe → RecipeIngredient` (two levels), `User → InventoryItem`,
`User → UserPreferences`. We deliberately did **not** hand-write "delete recipes, then
inventory, then prefs" in a `beforeDelete` hook: the DB is the single source of truth, and
a cascade can't forget a table the way a hand-rolled loop can. A `beforeDelete` hook would
only be needed for data with *external* side effects (blob storage, third-party resources) —
we have none.

## The Better Auth `deleteUser` flow

`auth.api.deleteUser({ body: { password }, headers })` re-verifies the password against the
credential account's hash and 400s on mismatch — that's why the UI asks the user to retype
it (no typed-phrase, no email token). We enabled it with `user: { deleteUser: { enabled:
true } }`. Better Auth deletes the user + sessions in its own flow; the FK cascade covers
`Account` and all app data. The form action re-checks `locals.user` itself because the
`(app)` layout guard runs on page *loads*, not before form *actions* — same reason
`changePassword` re-checks.

**Gotcha that surfaced here: a latent adapter bug.** Enabling `deleteUser` was the first
code path to call the custom adapter's `deleteMany`. It was broken two ways: it used a
top-level `.count()` (this Prisma Next client only allows `count()` inside `include()`
refinements) and `.delete()` (which removes only the *first* matching row). Fix:
`.aggregate((agg) => ({ n: agg.count() }))` for counts, `deleteAll()` / `updateCount()` for
bulk writes. Lesson: code paths that are never exercised are never really tested — a feature
that finally calls them is where the bug shows up.

**Gotcha: optional 1:1 back-reference isn't supported.** The plan called for
`preferences UserPreferences?` on `User`, but the SQL PSL provider rejects an optional 1:1
relation field on emit (`PSL_UNSUPPORTED_FIELD_TYPE`). It's unnecessary anyway: the FK lives
on the `UserPreferences` side, so the cascade works without a User-side back-reference (just
as `Session`/`Account` cascade with none). We kept the `Recipe[]` / `InventoryItem[]` list
back-refs only because they're handy for traversal.

## Testing a destructive flow

Two layers, because each proves something different:
- **`src/lib/server/auth/delete-user.test.ts`** (real DB): the cascade itself (delete a user
  row → their recipes/ingredients/inventory/prefs vanish, a *second* user's are untouched),
  plus the real `deleteUser` end-to-end (wrong password → rejected and data survives; correct
  password → user + cascaded data + sessions gone).
- **`src/routes/(app)/user/page.server.test.ts`** (mocked auth): the action's own branches —
  unauth → 401, empty/wrong password → 400, success → redirect to `/login?deleted=1` — without
  needing a live session.

*Django analogy:* the first is like a `TestCase` hitting the real test DB to confirm
`on_delete=CASCADE`; the second is a thin view test with the auth call mocked to assert the
view's redirect/error logic in isolation.
