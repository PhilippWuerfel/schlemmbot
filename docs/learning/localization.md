# Learning notes — Localization (English + German)

Companion to [`../plans/2026-06-09-localization-en-de.md`](../plans/2026-06-09-localization-en-de.md)
and ADR [`../decisions/0007-localization.md`](../decisions/0007-localization.md). Teaching content
lives here (not in code comments). Each section: **why** the design is what it is, the
Django→SvelteKit analogy, and open questions worth discussing.

---

## The whole thing is Django's i18n, unbundled

**Why.** Django ships i18n as one integrated feature; we built the same parts by hand because the
app is tiny (~15 copy-bearing files) and a library would be more machinery than the problem needs.
Mapping the pieces makes the design familiar:

| Django | Here | Job |
| --- | --- | --- |
| `LocaleMiddleware` | `hooks.server.ts` | Resolve the active language per request |
| `.po` catalogs | `src/lib/i18n/messages.ts` | Hold the translated strings |
| `{% trans %}` / `gettext` | `t()` / `translate()` | Render a string in the active language |
| `LANGUAGE_CODE` / `LANGUAGES` | `locales.ts` (`DEFAULT_LOCALE` / `LOCALES`) | Which languages exist |
| `request.LANGUAGE_CODE` | `event.locals.locale` | The resolved language, for this request |

The big difference: Django's catalog is loaded at runtime and a missing key silently falls back to
the source string. Ours is a **typed object** — `messages.ts` is constrained by
`satisfies Record<Locale, Record<MessageKey, string>>`, so a missing or misspelled `de` key is a
**compile error** (`bun run check`), caught before it ships. That's the payoff for hand-rolling:
the type checker becomes your "untranslated string" linter for free.

## Why the cookie is authoritative, not the database

**Why.** The single hardest constraint is **server-side first paint**: the very first byte must
carry the right language and the right `<html lang>`, *before* anything renders — even on the login
page, before there is a user to look up. If the locale lived only in the DB, `hooks.server.ts`
would have to do a database read on *every* request (including logged-out ones) just to pick a
language. So the **cookie** is the source SSR trusts — it's already on the request, free to read,
no query. The **DB** (`UserPreferences.language`) is the *durable* record: it survives a cleared
cookie and crosses devices. Two sources means they can disagree, so there are exactly two places
that **reconcile** them: the User-tab toggle (writes both) and login (copies the saved DB value
into the cookie). *Django analogy:* it's `LocaleMiddleware`'s precedence chain —
session/cookie/`Accept-Language` resolve the language without a model query; your `UserProfile.lang`
is the long-term record you sync into the session on login.

**Open question worth discussing.** We never re-read the DB in the hook. If you changed your
language on your phone, your laptop only catches up on its *next login* (when reconciliation runs),
not instantly. For a personal cooking app that's fine; a chat app might want a per-request check or
a push. Where's the line for you?

## `transformPageChunk`: stamping `<html lang>` without owning the response

**Why.** `app.html` has `<html lang="%lang%">` — a placeholder. SvelteKit streams the HTML in
chunks; `transformPageChunk` is the hook that lets you rewrite each chunk as it flies past, so we
swap `%lang%` for the resolved locale. The subtlety: Better Auth's `svelteKitHandler` calls
`resolve()` *for* us (it wraps the response), so we can't call `resolve()` ourselves to pass the
option. The fix is to **wrap `resolve`** — hand Better Auth a function that injects our
`transformPageChunk` and then delegates. *Django analogy:* middleware that post-processes
`response.content` on the way out, except streaming-aware and chunk-by-chunk.

## Why the translator lives in Svelte *context*, not a module global

**Why.** The tempting shortcut is a module-level `let locale = $state('en')` that every component
imports. On the client that works. On the **server it's a data leak**: one Node process renders
many users' requests concurrently, and a module global is shared across all of them — user A's
request setting it to `de` would bleed into user B's English render mid-flight. **Svelte context**
is scoped to a single component tree, i.e. a single render, so each SSR request gets its own. That's
why `setI18n()` runs in the root layout (once per render) and components read it with `useI18n()`.
*Django analogy:* never stash request state in a module global or class attribute — it's shared
across requests; you pass it through `request` or template context. Context *is* that per-request
channel here.

**The instant-switch trick.** The toggle should flip the UI immediately, before the persistence
round-trip finishes. So the layout holds the locale as a `$derived` over the server's
`data.locale` plus a transient `override` the toggle can set. On the next navigation the override is
cleared and the server value (now backed by the new cookie) takes over again — so the server stays
authoritative, the client just gets a head start.

## Localizing the AI, not just the chrome

**Why.** "Full" localization means a German UI yields German *recipes*, not English recipes in a
German shell. The model's language was pinned by one constant (`LANGUAGE = 'English'`); now the
prompt builders emit "Respond in {language}" from `AI_LANGUAGE_NAME[locale]`. The endpoints pick the
locale as `prefs?.language ?? locals.locale` — your **saved preference wins**, and the request
locale (cookie/header) is only the fallback for someone who never chose one. *Django analogy:* the
same `request.LANGUAGE_CODE` you'd pass to a template, handed instead to the prompt that builds the
LLM call.

## What we deliberately did *not* build

- **No locale-prefixed URLs** (`/de/recipes`). The language is a per-*user* preference, not a
  per-*URL* fact, so a cookie models it better than routing does — and it keeps every link untouched.
- **No pluralization/gender engine.** Two languages and simple `{name}` interpolation; if a string
  needs "1 recipe / 2 recipes" logic later, that's when a library earns its keep.
- **No re-translation of existing saved recipes.** Only newly generated content follows the locale;
  rows already in the DB stay as they were written.
