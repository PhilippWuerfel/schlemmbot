# schlemmbot — Full localization (English + German)

**Status:** ✅ Implemented (2026-06-09). Recorded in ADR
[`0007-localization.md`](../decisions/0007-localization.md). Touches the
AI prompt layer from ADR [`0006-ai-cooking-companion.md`](../decisions/0006-ai-cooking-companion.md)
and the preferences model from ADR
[`0005-recipe-storage-and-ownership.md`](../decisions/0005-recipe-storage-and-ownership.md).
Learning notes go to [`../learning/`](../learning/).

> **Note (2026-06-09):** The chat-driven edit feature (incl. `RecipeProposalReview` and the
> `proposal_*` / `chat_suggested_edit` / `recipe_preparing_edit` message keys listed here) was
> removed shortly after this work; those strings no longer exist. This doc records what
> localization originally touched.

**Date:** 2026-06-09

**Goal:** let a user switch the whole app between **English** and **German** from the **User tab**,
with the choice persisted and applied on every render:

1. **Static UI chrome** — nav, buttons, labels, headings, validation/error messages.
2. **Server-rendered first paint** — correct language on the very first byte (no flash of the
   wrong language, correct `<html lang>`), even before login.
3. **AI-generated content** — generated recipes and per-recipe chat respond in the active locale.

> **Scope discipline (owner, 2026-06-09):** keep it simple. **No** new i18n dependency — a
> hand-rolled typed message catalog. **No** locale-prefixed URLs (`/de/...`) — cookie-based
> switching only. **No** translation of existing saved recipe rows (only newly generated content
> is localized). Two locales only; manual `{name}` interpolation instead of a pluralization engine.

---

## Audience & how to read this

The owner is a **Python/Django developer learning Svelte + SvelteKit + Prisma Next**. Every phase
states **why** before **how**, with a Django analogy where one helps. Legend (same as prior plans):

- 🤖 = Claude does it (mechanical / config / intricate scaffolding / the *first* example of a pattern)
- 🙋 = owner does it (the learning reps — Svelte/SvelteKit; or "run it and observe")

No teaching comments land in the code — explanations are collected in the learning doc.

**Delivery:** 6 phases, each an independently reviewable unit. Claude pauses for owner review
between phases.

---

## Locked decisions

| Decision | Choice | Why |
| --- | --- | --- |
| i18n mechanism | **Hand-rolled typed catalog** (no library) | Small app (~15 copy-bearing files), no vendor lock-in, full TS type-safety via `satisfies`. |
| AI output | **Localized** | "Full" localization — German UI should yield German recipes/chat. |
| Locale source | **Cookie (authoritative for SSR) + DB preference (durable record) + `Accept-Language` (first-visit default)** | SSR needs the locale before any DB read; the DB keeps it across devices; the two are reconciled on login and on toggle, so `hooks.server.ts` does **no** per-request DB query. |

> Django analogy: this is Django's i18n split — `LocaleMiddleware` resolves the active language
> per request (our `hooks.server.ts`), `django.po` catalogs hold the strings (our `messages.ts`),
> a cookie/`Accept-Language` chooses the language, and `{% trans %}` renders it (our `t()`).

---

## Phase 1 — Locale core (`src/lib/i18n/`, new)

**Why:** one typed module that every layer (server prompts, SSR, client components) shares, so a
missing or mistyped translation is a **compile error**, not a runtime surprise.

- 🤖 `locales.ts` — the single source of truth:
  - `LOCALES = ['en', 'de'] as const`, `type Locale`, `DEFAULT_LOCALE = 'en'`.
  - `LOCALE_LABELS = { en: 'English', de: 'Deutsch' }` (for the toggle).
  - `AI_LANGUAGE_NAME = { en: 'English', de: 'German' }` (for prompts).
  - `isLocale(x): x is Locale` type guard.
  - `resolveLocale(acceptLanguage: string | null): Locale` — parse `Accept-Language`, return `de`
    if German ranks first, else `DEFAULT_LOCALE`.
- 🤖 `messages.ts` — the catalog, typed so both locales must stay in sync:
  ```ts
  export const messages = {
    en: { nav_recipes: 'Recipes', /* … */ },
    de: { nav_recipes: 'Rezepte',  /* … */ }
  } as const satisfies Record<Locale, Record<string, string>>;
  export type MessageKey = keyof (typeof messages)['en'];
  ```
  Supports simple `{name}`-style param interpolation.
- 🤖 `translate.ts` — framework-free `translate(locale, key, params?)`. Used by server code
  (prompts, server-side `fail()`/`error()` messages). The Svelte `t()` wraps this.
- 🤖 `context.svelte.ts` — **SSR-safe** reactive translator via Svelte **context** (NOT a
  module-global `$state`, which would bleed across concurrent SSR requests):
  - `setI18n(getLocale: () => Locale)` — called once in the root layout.
  - `useI18n()` → `{ get locale, t }`, where `t(key, params?) = translate(locale, …)`.
  - Locale held in a `$state` seeded from `data.locale` so the toggle switches the UI **instantly**
    client-side; a `$effect` in the root layout re-syncs it if `data.locale` changes.

**Verify:** `bun run check` passes; unit test `resolveLocale`/`isLocale`.

---

## Phase 2 — SSR wiring

**Why:** the server must know the language before it renders the first byte, set `<html lang>`, and
hand the locale to the client so hydration matches (no flash).

- 🤖 `src/app.html` — `<html lang="en">` → `<html lang="%lang%">`.
- 🤖 `src/hooks.server.ts` — resolve the locale once per request: a valid `locale` cookie wins,
  else `resolveLocale(Accept-Language)`. Store on `event.locals.locale`; replace `%lang%` via
  `transformPageChunk`. Keep the existing Better Auth `svelteKitHandler` flow intact.
- 🤖 `src/app.d.ts` — add `locale: import('$lib/i18n/locales').Locale` to `App.Locals`.
- 🤖 `src/routes/+layout.server.ts` (new) — `return { locale: locals.locale }` so the locale is in
  `page.data` everywhere and hydrates the client store.
- 🙋 `src/routes/+layout.svelte` — call `setI18n(() => data.locale)` + the re-sync `$effect`
  (a good Svelte-context learning rep).

> Django analogy: `hooks.server.ts` ≈ `LocaleMiddleware`; `+layout.server.ts` ≈ a context processor
> exposing the language to every template.

**Verify:** view source on any page shows `<html lang>` matching the cookie / `Accept-Language`.

---

## Phase 3 — Persist language in preferences

**Why:** the durable, cross-device record of the user's choice lives with their other preferences,
and the AI layer reads it there alongside `dietary`/`timeBudget`.

- 🤖 `src/prisma/contract.prisma` — add `language String?` to `model UserPreferences`. Apply via
  prisma-next (`bun run db:update`, then `bun run contract:emit`); follow
  `.agents/skills/prisma-next-migrations`. Nullable/optional → no backfill.
- 🤖 `src/lib/schemas/preferences.ts` — add `language: z.enum(LOCALES).nullable().optional()` to
  `preferencesInput`, plus a lenient read-side `languageValue = z.enum(LOCALES).nullable().catch(null)`.
- 🙋 `src/lib/preferences/types.ts` + `src/lib/server/models/userPreferences.ts` (`toDto`,
  `upsertForUser`) — thread `language` through, mirroring `dietary`/`timeBudget` (a clean
  copy-the-pattern rep).

**Verify:** `bun run test:db` — preferences round-trip incl. `language`.

---

## Phase 4 — Language toggle in the User tab + reconciliation

**Why:** the toggle is the single place that writes the choice; it must update **both** the cookie
(authoritative for SSR) and the DB (durable), and switch the visible UI immediately.

- 🤖 New remote function in `src/lib/remote-functions/preferences.remote.ts`: `setLanguage(locale)`
  — validate (`isLocale`), require session, `upsertForUser` (persist DB), and set the `locale`
  cookie via `getRequestEvent().cookies.set(...)` (path `/`, ~1yr, `sameSite: 'lax'`). This is the
  cookie ⇄ DB reconciliation point.
- 🤖 Reconcile on login — `src/routes/(auth)/login/+page.server.ts`: after a successful sign-in,
  set the `locale` cookie from the user's saved preference, so a returning user gets their language
  on the next request.
- 🙋 User tab UI — add a "Language" `Select` (English / Deutsch from `LOCALE_LABELS`) to
  `src/routes/(app)/user/+page.svelte` (its own small card/section). On change: update the i18n
  store (instant switch) **and** `await setLanguage(next)` (persist).

**Verify:** switch to Deutsch → UI flips instantly; reload → still German; new tab → still German.

---

## Phase 5 — Localize AI output

**Why:** "full" localization means German UI yields German recipes and chat. Today this is pinned
by a single `LANGUAGE = 'English'` constant.

- 🤖 `src/lib/server/ai/types.ts` — add `locale: Locale` to `GenerateContext`.
- 🤖 `src/lib/server/ai/prompt.ts` — drop the static `LANGUAGE`; `renderRules` uses
  `AI_LANGUAGE_NAME[ctx.locale]` for the `Respond in …` line.
- 🤖 `src/lib/server/ai/chat.ts` — `buildChatSystem(recipe, prefs, locale)` adds a
  "Respond in {language}" line; update `streamChat` + the mock reply.
- 🤖 Endpoints pass the locale (source: `prefs?.language ?? locals.locale`):
  - `src/routes/(app)/cook/generate/+server.ts` — add `locals`, pass `locale` into the context.
  - `src/routes/(app)/recipes/[id]/chat/+server.ts` and the edit/propose path
    (`src/lib/server/ai/edit.ts`) — thread `locale` likewise.

**Verify:** `generation.test.ts` / `edit.test.ts` assert "German" appears when `locale = 'de'`;
manual: generate + chat in German.

---

## Phase 6 — Replace hardcoded strings + docs

**Why:** the actual translation work, plus the architecture record.

**The repetitive pattern** (apply per file): import `useI18n()` in `.svelte` (or `translate()` /
the schema helper in server `.ts`), add `en`/`de` entries to `messages.ts`, replace literals with
`t('key')`. shadcn UI primitives under `src/lib/components/ui/**` carry no app copy — leave them.
Representative files (not exhaustive):

- 🤖 Nav: `src/lib/components/nav/nav-items.ts` (store a `MessageKey`, not a literal `label`) +
  `NavShell.svelte` (translate at render). The "schlemmbot" wordmark stays.
- 🙋 User/prefs: `user/+page.svelte`, `src/lib/preferences/PreferencesForm.svelte`.
- 🙋 Inventory: `inventory/+page.svelte`, `src/lib/inventory/InventoryForm.svelte`.
- 🙋 Recipes/cook/chat: `recipes/+page.svelte`, `recipes/[id]/+page.svelte`, `cook/+page.svelte`,
  and components `RecipeCard`, `StreamingRecipeCard`, `ChatPanel`, `RecipeEditForm`,
  `RecipeProposalReview`.
- 🙋 Auth/landing: `(auth)/login/+page.svelte`, `(auth)/register/+page.svelte`, `routes/+page.svelte`.
- 🤖 Server-side messages (translate with `locals.locale`): the `account` schema messages and the
  `fail()`/`error()` strings in the relevant `+page.server.ts` / `+server.ts` handlers.
- 🤖 Formatting: review `src/lib/format.ts` — current `formatQuantity` is locale-neutral (no change
  now); if any date/number formatting is added, route it through `Intl.*` with the active locale.

**Docs (🤖):**
- New ADR `docs/decisions/0007-localization.md`: typed-catalog choice; cookie = authoritative SSR
  source + DB = durable record + reconciliation points; AI-output localization.
- Update `docs/architecture.md`, `AGENTS.md` (links + an "Add a localized string" common task),
  `docs/agent-rules/ai.md` (prompt language is now locale-driven), a `docs/learning/` walkthrough
  (why-before-how for the owner), and `docs/product/roadmap.md`.
- Run `bun run docs:check`.

---

## Tests (per `docs/agent-rules/testing.md`)

- `resolveLocale` / `isLocale`: `Accept-Language` parsing, cookie precedence, fallback.
- `messages.ts`: a test asserting `de` has every `en` key (catches untranslated keys).
- Preferences round-trip incl. `language` (`userPreferences.test.ts` / `preferences.remote.test.ts`).
- `setLanguage` remote: unauthenticated rejected; authed persists **and** sets the cookie.
- AI prompt: `renderRules` / `buildChatSystem` emit "German" when `locale = 'de'`.
- Optional E2E (playwright-cli skill): log in as the seeded demo user, switch to Deutsch, assert
  nav + `<html lang="de">` + persistence across reload.

## End-to-end verification

1. `bun run check` — types; the `satisfies` catalog turns any missing message key into an error.
2. `bun test src/lib` + `bun run test:db`.
3. `bun run dev`, log in as the seeded demo user:
   - User tab → **Deutsch** → labels flip instantly; reload → still German; source → `<html lang="de">`.
   - Generate recipes / open chat → AI content in German.
   - Log out / fresh browser with German `Accept-Language` → landing + login render German.
4. `bun run docs:check`.

## Out of scope

- Locale-prefixed URLs (`/de/...`) — cookie switching only.
- Languages beyond en/de; pluralization/gender tooling.
- Translating existing user-saved recipe rows (only newly generated content is localized).
