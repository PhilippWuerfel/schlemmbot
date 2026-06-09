# schlemmbot — Account deletion + User foreign keys

**Status:** ✅ Implemented (2026-06-05). Follows
[`2026-06-04-mvp-data-models-and-ux-foundation.md`](./2026-06-04-mvp-data-models-and-ux-foundation.md)
on branch `mvp-foundation` (still in PR, not merged). Learning notes will go to
[`../learning/mvp-foundation.md`](../learning/mvp-foundation.md).

**Date:** 2026-06-05

**Goal:** turn the ownership model from "convention" into a "guarantee", and ship a
GDPR-grade **Delete account** feature.

1. Give every app-owned entity a **real foreign key** to `User` with
   `onDelete: Cascade` (today they carry a bare `userId` with no FK).
2. Add a **Delete account** form action on the User tab that re-authenticates with the
   password and removes the user; the FK cascade erases all their data.

---

## Audience & how to read this

The owner is a **Python/Django developer learning Svelte + SvelteKit + Prisma Next**.
Every phase states **why** before **how**, with a Django analogy where one helps. Same
legend as the MVP plan:

- 🤖 = Claude does it (mechanical / config / intricate scaffolding / the *first* example of a pattern)
- 🙋 = owner does it (the learning reps; or "run it and observe")

No teaching comments land in the code — explanations are collected in the learning doc.

---

## Why now — validating the "FK + cascade" decision

This is **not** a reversal of [ADR 0005](../decisions/0005-recipe-storage-and-ownership.md).
ADR 0005 deliberately deferred the FK — its *Open Change Points* say a real `User` FK +
`onDelete` cascade is *"deferred until account deletion is built (revisit the
plain-`userId` convention then)."* Building account deletion **is** that revisit moment.

The validation, point by point:

- **A "link to a user" is a foreign key.** A bare `userId String` is a *convention* — the
  DB does not know the column means anything. A `@relation(... references: [id])` is a
  *guarantee*: Postgres rejects a `Recipe` whose `userId` points at no real user. That is
  exactly the referential integrity we want, and it catches owner-id bugs at the DB.
  *Django:* we are upgrading `user_id = UUIDField()` to
  `user = ForeignKey(User, on_delete=models.CASCADE)`.

- **GDPR deletion becomes a cascade, and the cascade really fires in this stack.**
  `Session`/`Account` already cascade off `User` here, so we know the contract emits
  `ON DELETE CASCADE` DDL and Postgres/PGlite enforces it regardless of which ORM issues
  the `DELETE`. Deleting the user row will cascade `User → Recipe → RecipeIngredient`,
  plus `User → InventoryItem` and `User → UserPreferences`. Multi-level cascades are fine
  in Postgres.

- **The one real objection from ADR 0005 does not apply here.** The bare-`userId`
  rationale was "an external IdP might mean there is no local `User` row to FK to." But
  Better Auth *requires* a local `User` table (our adapter writes it), so a local user row
  is guaranteed to exist; even a future external-IdP integration would sync **into** that
  table. The FK target is stable. We keep one local user table we own; app entities FK to
  it; if identity ever moves off-DB, we keep the table and only change who writes into it.

- **Cascade is the safety net, not the only mechanism.** Better Auth still deletes
  sessions/accounts explicitly in its own flow; the FK cascade additionally makes app-data
  cleanup automatic and impossible to forget. Anything with *external* side effects (blob
  storage, audit trail, third-party resources) would belong in a `beforeDelete` hook — we
  have none today, so the cascade covers 100% of the data.

**Verdict:** adopt the FK + `onDelete: Cascade` now. Best practice and the planned moment.

---

## Locked decisions (from owner, 2026-06-05)

| Decision | Choice | Consequence |
|---|---|---|
| Delete confirmation | **Re-enter password** | Use Better Auth `deleteUser` with `body.password`; it verifies the credential account's hash and 400s on mismatch. No typed-phrase, no email token. |
| App-data removal | **FK cascade only** | No explicit app deletion in `beforeDelete`; the DB is the single source of truth. |
| Post-deletion UX | **`/login?deleted=1` with a notice** | Redirect to login; the login page shows a one-time "Your account has been deleted." message. |
| ADR 0005 | **Replace in place** (not a new superseding ADR) | 0005 is unmerged, so we rewrite it directly. **Keep** its still-valid *hybrid recipe storage* decision; **replace** the ownership-convention section with the FK decision. (Deleting the whole file would lose the storage decision — so rewrite, don't delete.) |
| Scope this iteration | Schema FK + Delete-account feature + tests + ADR + learning notes | Email-verification deletion flow and account *anonymization* stay out of scope. |

### "Ask First" sign-off (resolved 2026-06-05 — execute without re-prompting)

These three touch the AGENTS.md *Ask First* list and were discussed and approved up front,
so the phases below can run uninterrupted:

1. **Better Auth config change** — enable `user.deleteUser.enabled`. Approved. The
   `/delete-user` endpoint is session-gated; we always send the password (hash-verified),
   and without a password Better Auth's session **freshness** (`freshAge`, default 1 day)
   applies. No new exposure beyond what an open session already grants. No
   passkey/provider/session-model change.
2. **Contract schema change** — `User` FK + `onDelete: Cascade` on the app entities,
   altering ADR 0005's documented ownership semantics. Approved; reversible (drop
   constraint); validates existing rows on `db:update`.
3. **Rewriting a decision doc** — ADR 0005 rewritten **in place** (keep the hybrid-storage
   decision, replace the ownership section). Approved; file/number/links unchanged.

---

## Mental model — what changes and what doesn't

```txt
Browser (.svelte)  — Danger Zone card: password field + AlertDialog confirm
  → form action  deleteAccount  (+page.server.ts)         ← submit-and-navigate (PRG)
    → re-check session (locals.user)
    → auth.api.deleteUser({ body: { password }, headers })  ← Better Auth verifies password
       → internalAdapter.deleteUser(id) → our adapter → db.orm.User.delete()
          → Postgres ON DELETE CASCADE erases Recipe / RecipeIngredient /
            InventoryItem / UserPreferences / Session / Account
    → redirect(303, '/login?deleted=1')   ← login page shows a one-time notice
```

**Unchanged:** owner-scoping in the model layer (`owner-scope.ts`, `.where({ id, userId })`).
The FK does **not** replace it — they do different jobs:

| Mechanism | Job |
|---|---|
| Owner-scoped query (`where userId`) | **Security** — stops user A reading/writing user B's rows |
| Foreign key | **Integrity** — every `userId` points at a real user |
| `onDelete: Cascade` | **Lifecycle** — deleting a user erases their rows automatically |

*Django analogy:* the owner-scope helpers are like always calling
`Recipe.objects.filter(user=request.user)`; the FK + cascade is the `ForeignKey(...,
on_delete=CASCADE)` declaration. You want both — filtering is per-query, the FK is structural.

---

## Phase 1 — Foreign keys + cascade (schema) 🤖

**Why:** make ownership a DB guarantee and enable the cascade the delete feature relies on.

**How.** In `src/prisma/contract.prisma`, add the relation to each app entity (the bare
`userId` column stays — the FK *uses* it):

```prisma
model Recipe {
  // ...existing fields...
  userId String
  user   User @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model InventoryItem {
  // ...
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model UserPreferences {
  // ...  (userId is @unique → this is a 1:1)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

And add the **explicit back-references** on `User` — prisma-next@0.12 does **not**
auto-derive them (same gotcha as `Recipe.ingredients` in ADR 0005):

```prisma
model User {
  // ...
  recipes        Recipe[]
  inventoryItems InventoryItem[]
  preferences    UserPreferences?
}
```

`RecipeIngredient` is untouched — it stays transitively owned via `Recipe`, and now
cascades two levels (`User → Recipe → RecipeIngredient`).

Then regenerate + apply:

- 🤖 `bun run contract:emit`
- 🤖 `bun run db:update` (≈ Django `makemigrations` + `migrate`)
- 🙋 run it and confirm it applies cleanly against your worktree DB.

**Risk to watch:** adding the FK constraint validates existing rows. Seed data uses the
demo user's id, so it should pass; if any orphan `userId` exists, `db:update` fails until
it is cleaned up.

---

## Phase 2 — Enable Better Auth `deleteUser` 🤖

**Why:** use the framework's supported deletion path (password verification, session +
cookie cleanup, lifecycle hooks) instead of hand-rolling a `db.orm.User.delete()`.

**How.** In `src/lib/server/auth/index.ts`, add to the `betterAuth({ ... })` config:

```ts
user: {
  deleteUser: { enabled: true }
}
```

No `beforeDelete` (FK cascade handles app data), no `sendDeleteAccountVerification`
(no email flow). This is an **"Ask First" auth-config change** per AGENTS.md — recorded in
this plan and the ADR.

> Note: in the immediate password path, Better Auth deletes the user + sessions but leaves
> `Account` cleanup to the DB cascade (the existing `Account → User` cascade). One more
> reason the cascade is load-bearing, not cosmetic.

---

## Phase 3 — `deleteAccount` form action 🤖 + UI 🙋

**Why:** destructive, navigation-changing action → SvelteKit **form action** (PRG),
consistent with `changePassword`/`logout` already on this page and with ADR 0004.

**Server** — add to `src/routes/(app)/user/+page.server.ts` `actions`:

```ts
deleteAccount: async ({ request, locals }) => {
  if (!locals.user) return fail(401, { deleteError: 'Not signed in.' });

  const data = await request.formData();
  const parsed = deleteAccountInput.safeParse({ password: data.get('password') ?? '' });
  if (!parsed.success) {
    return fail(400, { deleteError: parsed.error.issues[0]?.message ?? 'Invalid input.' });
  }

  try {
    await auth.api.deleteUser({
      body: { password: parsed.data.password },
      headers: request.headers
    });
  } catch (error) {
    if (error instanceof APIError) return fail(400, { deleteError: error.message });
    throw error;
  }
  throw redirect(303, '/login?deleted=1');
}
```

- 🤖 add a `deleteAccountInput` Zod schema to `src/lib/schemas/account.ts`
  (`{ password: z.string().min(1, 'Password is required.') }`), mirroring `changePasswordInput`.
- 🤖 **login page notice:** in `(auth)/login/+page.svelte`, when `?deleted=1` is present
  (read `page.url.searchParams` via the load or `$page`), show a one-time
  "Your account has been deleted." message above the form.

**UI** — `src/routes/(app)/user/+page.svelte`: a **Danger Zone** `Card` (separated from
the password card) with a password `Input` and a `destructive` button, gated behind a
shadcn-svelte `AlertDialog` confirm ("This permanently deletes your account and all your
recipes, inventory, and preferences. This cannot be undone."). Show `form?.deleteError`.

- 🙋 this is the Svelte rep — wire the `AlertDialog` + `use:enhance` form yourself; Claude
  scaffolds the first version if you want a reference.

---

## Phase 4 — Tests 🤖

Per `testing.md` / AGENTS.md (protected feature → include unauth + wrong-input cases):

1. **Model/cascade (DB test, `bun run test:db`):** create user + recipe (+ ingredient) +
   inventory + preferences; delete the user row; assert all child rows are gone and a
   second user's rows are **untouched**. Proves the cascade and that it is owner-bounded.
2. **Action — wrong password:** `deleteAccount` with a bad password → `fail(400)`, user and
   data still present.
3. **Action — unauthenticated:** no `locals.user` → `fail(401)`.
4. **Action — happy path:** correct password → redirect to `/login?deleted=1`, user +
   cascaded data gone, session cookie cleared.

---

## Phase 5 — Docs & governance 🤖

- **Rewrite [ADR 0005](../decisions/0005-recipe-storage-and-ownership.md) in place**
  (it is unmerged): keep the *hybrid recipe storage* decision verbatim; replace the
  *ownership convention* + *Hard Principles* + *Open Change Points* so they state: app
  entities carry `userId` **and** a real `User` FK with `onDelete: Cascade`; account
  deletion is a cascade; owner-scoping remains the per-query security boundary. Remove the
  "FK deferred" language.
- Update `docs/agent-rules/database.md` ("owned entities declare a `User` FK + cascade")
  and `docs/agent-rules/auth-security.md` (account-deletion path).
- Add a **Delete account** section to `docs/learning/mvp-foundation.md`: FK vs. bare id,
  cascade vs. app-level delete, why both owner-scope *and* FK, the Better Auth deleteUser
  flow — with the Django analogies above.
- `bun run docs:check` after doc edits.
- Roadmap: tick account deletion if it is listed (`docs/product/roadmap.md` is already
  dirty in the working tree — confirm what that edit is before committing alongside).

---

## Out of scope (deferred)

- Email-verification deletion flow (`sendDeleteAccountVerification`) — needs email sending,
  which is not set up.
- **Anonymization** instead of hard delete (keep rows, null the PII) — only relevant if we
  later need to retain recipes for analytics; hard delete is the GDPR-clean default now.
- A canonical `Ingredient` catalog (already deferred in ADR 0005).

---

## Pre-land checklist

- [ ] `bun run contract:emit` + `bun run db:update` apply cleanly
- [ ] `bun run check`
- [ ] `bun run test:db` (cascade test) + action tests green
- [ ] in-browser: delete a throwaway user, confirm redirect to `/login` and that re-login fails
- [ ] ADR 0005 rewritten; `database.md` / `auth-security.md` updated; `bun run docs:check`
- [ ] learning notes added
