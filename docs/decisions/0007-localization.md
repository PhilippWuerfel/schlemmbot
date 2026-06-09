# ADR 0007: Localization — English + German via a typed message catalog

## Status

Accepted (2026-06-09). Implements the plan
[`../plans/2026-06-09-localization-en-de.md`](../plans/2026-06-09-localization-en-de.md).
Touches the AI prompt layer from ADR
[`0006-ai-cooking-companion.md`](./0006-ai-cooking-companion.md) and the preferences model
from ADR [`0005-recipe-storage-and-ownership.md`](./0005-recipe-storage-and-ownership.md).

## Context

The app must switch wholesale between **English** and **German** from the User tab, with the
choice persisted and applied on every render. "Full" localization means three layers must
follow the active locale: the static UI chrome, the **server-rendered first paint** (correct
`<html lang>` and no flash of the wrong language, even before login), and the **AI-generated
content** (recipes and chat). The app is small (~15 copy-bearing files) and we want to avoid a
new runtime dependency and vendor lock-in.

## Decision

**Hand-rolled, typed message catalog — no i18n library.** All copy lives in
`src/lib/i18n/messages.ts` as `{ en: {...}, de: {...} } satisfies Record<Locale, Record<MessageKey, string>>`.
The `satisfies` constraint makes a missing or misnamed translation a **compile error**
(`bun run check`), not a runtime surprise. `src/lib/i18n/locales.ts` is the single source of
truth for which locales exist (`LOCALES`, `Locale`, `DEFAULT_LOCALE`), their display names
(`LOCALE_LABELS`), the AI language names (`AI_LANGUAGE_NAME`), the `isLocale` guard, and the
`Accept-Language` resolver (`resolveLocale`). `translate(locale, key, params?)` is
framework-free (used by server code); the Svelte `t()` from `context.svelte.ts` wraps it.
Manual `{name}` interpolation; no pluralization engine (two locales only).

**The locale is resolved from three sources with a clear authority order.** The **cookie** is
authoritative for SSR (it is the only source available before any DB read); the **DB
preference** (`UserPreferences.language`) is the durable, cross-device record; **`Accept-Language`**
is the first-visit default. `hooks.server.ts` resolves the active locale **once per request**
with **no DB query** — a valid `locale` cookie wins, else `resolveLocale(Accept-Language)` —
stores it on `event.locals.locale`, and injects it into `<html lang="%lang%">` via
`transformPageChunk`. `+layout.server.ts` exposes it as `data.locale` so the client store seeds
from it and hydration matches.

**Two writers, two reconciliation points.** The User-tab toggle (`setLanguage` remote function)
is the single writer of the choice: it persists to the DB **and** sets the cookie, so the two
sources agree. Login (`(auth)/login/+page.server.ts`) seeds the cookie from the saved DB
preference, so a returning user gets their language on the next request even on a fresh browser.
These are the only places the cookie ⇄ DB pair is reconciled.

**SSR-safe reactive translator via Svelte context.** `setI18n` (root layout) registers the
translator in **Svelte context**, not a module-global `$state` — a module global is shared
across concurrent SSR requests and would bleed one user's locale into another's render. The
layout holds the locale in client `$state` (a `$derived` over server `data.locale` plus a
transient override) so the toggle flips the UI instantly; navigation re-seeds it from the
authoritative server value.

**AI output is localized.** The pinned `LANGUAGE = 'English'` constant is gone. `GenerateContext`
carries a `locale`; `renderRules`/`buildChatSystem`/`buildEditSystem` emit a "Respond in
{language}" line from `AI_LANGUAGE_NAME[locale]`. Endpoints pass
`locale = prefs?.language ?? locals.locale` (the saved preference wins; the request locale is
the fallback).

**No locale-prefixed URLs.** Cookie-based switching only — no `/de/...` routes.

## Consequences

- Adding a string is: add the `en` + `de` pair in `messages.ts`, then `t('key')` (or
  `translate(locale, 'key')` server-side). A forgotten translation fails `bun run check`.
- `hooks.server.ts` stays cheap (no per-request DB read); the cost is the cookie/DB
  reconciliation logic at the two write points.
- Existing saved recipe rows are **not** translated — only newly generated content is localized.
- Adding a third locale starts in `locales.ts` (extend `LOCALES`) and is then driven by the
  compiler: every `de`-complete catalog entry must gain the new locale or `check` fails.
- shadcn UI primitives under `src/lib/components/ui/**` carry no app copy and are left untouched.

## Alternatives considered

- **An i18n library** (e.g. `svelte-i18n`, `paraglide`, `inlang`): rejected for a ~15-file app —
  a new dependency and runtime for what a typed object gives us with full type-safety and zero
  bundle cost.
- **Locale-prefixed URLs** (`/de/...`): rejected — more routing surface and link rewriting than a
  cookie needs; the choice is a per-user preference, not a per-URL fact.
- **Per-request DB read in `hooks.server.ts`** to resolve the locale: rejected — it would run on
  every request including unauthenticated ones; the cookie carries the same answer for free.
- **Module-global reactive translator**: rejected — unsafe under concurrent SSR (cross-request
  locale bleed). Svelte context scopes it per render.
