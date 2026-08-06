# Plan: Legal & info pages — About, Imprint, Privacy

## Context

schlemmbot is approaching a public MVP. A German-operated web app that stores
personal data and sends some of it to a third-party LLM legally needs an
**Impressum** (§5 DDG/TMG) and a **Datenschutzerklärung** (GDPR Art. 13), plus a
short **About** page that explains what the app is. None of these pages exist yet,
and there is no footer to reach them from.

The privacy content must reflect schlemmbot's *actual* data flows (verified
against the code): **Better Auth** (email+password; sessions log IP + User-Agent),
**Anthropic/Claude** as an LLM processor, stored excluded ingredient names (without
asking why and with an instruction not to enter health or medical details), recipes,
inventory and chat content, user-entered prompts, a `locale` cookie + session cookie,
**no email sending**, **no analytics**, self-hosted Docker/Postgres on a VPS. Prompts
and chat can contain whatever the user enters, including health or medical details.

Confirmed decisions:
- **Imprint & Privacy:** **static bilingual** — German + English shown together on
  the page (two-column on desktop, stacked on mobile). These pages read **no**
  locale state and do **not** go through the `t()` system; the text is static
  legal content. This is the legally safer choice (a German visitor browsing the
  UI in English still sees the German Impressum/Datenschutz) and the simplest (no
  locale-branching logic).
- **About:** **locale-switched** — shows only the active UI language (reads better
  as short marketing copy), kept **very short**. Its body still lives outside
  `messages.ts`.
- **i18n touches UI chrome only:** the footer link labels and the User-page "Legal"
  heading are reusable UI strings → those few keys go in `messages.ts`. No legal
  prose ever enters `messages.ts`.
- **Navigation:** a small footer (About · Imprint · Privacy) on the homepage, auth,
  and legal pages, **plus** a legal-links group on the in-app User page. No footer
  on the authenticated sidebar/tab-bar app pages.

> ⚠️ Not legal advice. This is a faithful template grounded in the codebase. The
> owner should review the treatment of sensitive content users may enter in prompts/chat,
> Anthropic-as-processor / US-transfer, and hosting paragraphs before going live.

## Approach

### 1. Routing — a public `(legal)` route group

New public route group (no auth guard; inherits i18n from the root layout):

```
src/routes/(legal)/+layout.svelte      # prose container + footer + back-to-home wordmark
src/routes/(legal)/about/+page.svelte
src/routes/(legal)/imprint/+page.svelte
src/routes/(legal)/privacy/+page.svelte
```

**About** reads the active locale from `useI18n()` and renders the matching block:

```svelte
<script lang="ts">
  import { useI18n } from '$lib/i18n/context.svelte';
  import { about } from '$lib/content/legal/about';
  const i18n = useI18n();
  const doc = $derived(about[i18n.locale]);   // locale is reactive → switches live
</script>
```

`useI18n()` already exposes a reactive `locale` getter
(`src/lib/i18n/context.svelte.ts:29`), so toggling the language re-renders About
with no round-trip — the same mechanism the rest of the app uses.

**Imprint & Privacy** read **no** locale — they render both language blocks
unconditionally in a two-column (desktop) / stacked (mobile) layout.

### 2. Content — dedicated content files, never `messages.ts`

No legal prose goes into `messages.ts`. Each page's body lives in its own file:

```
src/lib/content/legal/about.ts     # Record<Locale, AboutDoc>  — locale-keyed (About only)
src/lib/content/legal/imprint.ts   # { de: ImprintDoc, en: ImprintDoc } — both rendered
src/lib/content/legal/privacy.ts   # { de: PrivacyDoc, en: PrivacyDoc } — both rendered
src/lib/content/legal/operator.ts  # shared constants: name, address, phone, email
```

Shape each doc as structured data (title + `sections: { heading, body[] }[]`,
where `body` items are paragraphs or string lists) so the pages map over sections
with one uniform prose renderer — no markup duplication. Imprint/Privacy render the
`de` and `en` docs side by side; About picks `about[locale]`. Pull the operator
constants (name, address, phone, email) from `operator.ts` so they're defined once.

`Locale` / `LOCALES` come from `src/lib/i18n/locales.ts`; type the About record as
`Record<Locale, AboutDoc>` so a missing translation is a compile error.

**In `src/lib/i18n/messages.ts`** add only short UI-chrome keys to both `en` and
`de`: `footer_about`, `footer_imprint`, `footer_privacy`, and `user_legal`
(User-page link-group heading). That's the *only* i18n touch. Page `<title>`s live
in the content files.

### 3. Footer component + insertion points

`src/lib/components/Footer.svelte` — a thin centered row of three links
(`/about`, `/imprint`, `/privacy`) using `t('footer_*')`, styled with the app's
tokens (`text-sm text-muted-foreground hover:text-foreground`, top border).

Render it on the **public + auth + legal** surfaces only:
- `src/routes/(legal)/+layout.svelte` — include directly.
- `src/routes/(auth)/+layout.svelte` — add below the centered card.
- `src/routes/+page.svelte` (homepage landing) — add at the bottom.

Do **not** add it to `src/routes/(app)/+layout.svelte` (NavShell) — the mobile
bottom tab bar + safe-area insets make a footer there awkward.

### 4. User-page legal links (in-app access)

In `src/routes/(app)/user/+page.svelte`, add a small "Legal" link group (reuse the
existing `Card` + `Separator` pattern already on that page) linking to `/about`,
`/imprint`, `/privacy` under a `t('user_legal')` heading, so logged-in users can
reach them without a footer.

### 5. Styling

Match the existing app conventions (no new dependencies — there's no typography
plugin):
- Container: `mx-auto flex max-w-3xl flex-col gap-6 px-6 py-10` (same family as
  the User page's `max-w-2xl` column).
- Headings: `text-2xl font-semibold` (page) / `text-lg font-medium` (section);
  body `text-muted-foreground leading-relaxed space-y-…`; lists
  `list-disc list-inside space-y-1`.
- Wordmark link back to `/` using `BRAND` from `$lib/brand.ts` (`'SCHLEMMERai'`),
  matching the auth shell (`(auth)/+layout.svelte:10`).
- Technical tokens (cookie names, `ANTHROPIC_API_KEY`) in `<code>`; external links
  (e.g. Anthropic's privacy policy) with `target="_blank" rel="noopener"`.
- **Bilingual layout (Imprint/Privacy):** `grid gap-8 md:grid-cols-2` with the
  German column left, English right; collapses to a single stacked column on
  mobile. A small `lang="de"` / `lang="en"` label tops each column. About uses the
  plain single-column container (no grid).

## Content outline (what each page says)

### About (very short, en + de)
Short and concrete, no greenwashing:
- One line: SCHLEMMERai is a personal cooking companion that generates recipes from
  what you already have in your kitchen, within your dietary choices and excluded ingredients.
- The Planetary Health Diet (EAT-Lancet Commission) aims at eating that stays both
  nutritionally adequate and within the planet's ecological limits (land, water,
  climate, biodiversity). In SCHLEMMERai it's **default, overridable guidance** that
  shapes suggested recipes — not a rule, and your dietary settings and excluded ingredients always
  win.
- One line: a private side-project by Philipp Würfel. Close with the contact email.

### Imprint (Impressum)
- **Angaben zum Anbieter / Service provider:** Philipp Würfel · Allerstraße 7 ·
  12049 Berlin · Deutschland.
- **Kontakt / Contact:** Telefon +49 176 61335913 · E-Mail
  **schlemmerai@mailbox.org**.
- **Haftungsausschluss / Disclaimer:** Haftung für Inhalte, Haftung für Links,
  Urheberrecht (standard German clauses).
- Footer note: applies to the private project "SCHLEMMERai" by Philipp Würfel.

### Privacy (Datenschutzerklärung) — grounded in the codebase
Verified against `src/prisma/contract.prisma`, `src/lib/server/auth/index.ts`,
`src/lib/server/ai/*`, `src/lib/i18n/cookie.ts`:

1. **Verantwortlicher / Controller** — same name/address/email as Imprint.
2. **Account & registration** — email, name, hashed password, `emailVerified`
   flag (Better Auth). Legal basis Art. 6(1)(b) (contract).
3. **Session data** — per-session **IP address + User-Agent** stored for auth/
   security (Better Auth `Session` model). Art. 6(1)(f) (legitimate interest).
4. **Preferences incl. excluded ingredients** — dietary choice, excluded ingredient
   names, household size, time budget, language. The field asks for no reason and the
   UI instructs users not to enter health or medical details; it therefore does not
   inherently store Art. 9 health data. Used to personalise recipes under Art. 6(1)(b).
   The labels are **Things I avoid** (English) and **Was ich meide** (German).
5. **User content** — recipes, inventory items and recipe-chat messages are stored in
   our Postgres DB and deleted with the account. Free-text prompts and chat can contain
   user-entered health, medical, or other sensitive details despite the instruction not
   to enter them; the privacy text must disclose this possibility.
6. **AI recipe generation (Anthropic / Claude)** — when generation/chat is used,
   we transmit inventory, dietary prefs, excluded ingredient names, prompts and conversation
   to **Anthropic** (a US processor); note DPA/standard contractual clauses, link
   to Anthropic's privacy policy, and that **with no `ANTHROPIC_API_KEY` the app
   runs offline and sends nothing**.
7. **Cookies & storage** — session cookie (Better Auth, auth) and `locale` cookie
   (~1 year, language preference); both technically necessary → no consent banner;
   **no analytics/tracking**.
8. **No emails** — the app sends no verification/marketing/reset emails.
9. **Hosting** — self-hosted server (Docker/Postgres), hosted at IONOS (Germany).
10. **Your rights** — access, rectification, erasure, portability, objection,
    complaint to a supervisory authority; note **self-service account deletion**
    on the User page cascades all personal data.
11. **Status** — "Stand: Juni 2026" / "Last updated: June 2026".

## Files

**New**
- `src/routes/(legal)/+layout.svelte`
- `src/routes/(legal)/about/+page.svelte`
- `src/routes/(legal)/imprint/+page.svelte`
- `src/routes/(legal)/privacy/+page.svelte`
- `src/lib/components/Footer.svelte`
- `src/lib/content/legal/about.ts`        # locale-keyed
- `src/lib/content/legal/imprint.ts`      # de + en, both rendered
- `src/lib/content/legal/privacy.ts`      # de + en, both rendered
- `src/lib/content/legal/operator.ts`     # shared name/address/phone/email

**Modified**
- `src/lib/i18n/messages.ts` — add `footer_about/imprint/privacy`, `user_legal`
  (both locales).
- `src/routes/(auth)/+layout.svelte` — render `<Footer/>`.
- `src/routes/+page.svelte` — render `<Footer/>`.
- `src/routes/(app)/user/+page.svelte` — add Legal link group.

## Verification

1. `bun run dev` (real Node/Bun dev server, not Vite-only checks). Visit `/about`,
   `/imprint`, `/privacy` — all render, public (works logged out).
2. Toggle language on the User page → **About** switches en ⇄ de live; **Imprint
   & Privacy** always show both languages regardless of locale (two columns on
   desktop, stacked on mobile). Footer labels switch with the toggle.
3. Footer appears on `/`, `/login`, `/register`, and the legal pages; links
   navigate correctly. Footer is **absent** on `/recipes`, `/inventory`, `/cook`,
   `/user`.
4. User page shows the Legal link group; each link lands on the right page.
5. `bun run check` (svelte-check) + `bunx tsc --noEmit` pass — the About
   `Record<Locale, …>` typing guarantees both locales are present.
6. Proofread Imprint/Privacy: email is `schlemmerai@mailbox.org`, and the
   paragraphs about Anthropic, excluded ingredients and user-entered sensitive content are present
   and correct.

## Out of scope (MVP)
- A cookie-consent banner (only technically-necessary cookies → not required).
- An on-page language switcher. Imprint/Privacy show both languages; About follows
  the visitor's resolved locale (cookie / browser, and the User-tab toggle when
  logged in). A logged-out visitor can't switch language on `/about` itself — fine
  for MVP; an inline `DE | EN` link could be added later if wanted.
- Markdown/CMS rendering, a typography plugin, or versioned legal-doc history.
