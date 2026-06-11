# Plan: Account user flow (homepage → login / register)

## Context

Today the account flow is broken end-to-end (see the screenshot the owner shared):

- **No homepage.** `src/routes/+page.server.ts` blindly `redirect(307 → /recipes)`. The
  `(app)` group guard then bounces a logged-out visitor to `/login`. There is no real
  entry point and no way to reach registration.
- **Auth pages have no layout.** `(auth)/login` and `(auth)/register` render a bare
  `<h1>` + `<form>` with `<Label>` *wrapping* `<Input>` — no card, centering, spacing,
  or max-width. That is exactly the unstyled, full-width-pill look in the screenshot.
  Compare `(app)/user/+page.svelte`, which is properly composed with `Card.*` and
  `<Label for>` / `<Input id>` pairs.
- **No cross-navigation.** Login has no "Register" link and vice-versa.
- **No shared validation.** `src/lib/schemas/account.ts` only covers change-password /
  delete. Login & register do ad-hoc `typeof === 'string'` checks server-side and have
  zero client feedback.

**Goal:** a simple, best-practice account flow — branded landing → Login *or* Register →
into the app — built from existing shadcn-svelte primitives, mobile-first, i18n-complete.

> Django analogy: we're adding the equivalent of a public `home` view, a clean
> `login`/`register` template that extends a shared `base_auth.html`, a `LOGIN_REDIRECT`,
> and `forms.py` validators shared by the view and the template.

### Locked decisions (from owner)

- **Homepage:** branded landing for logged-out visitors (wordmark + tagline + Login /
  Register buttons); logged-in users still auto-redirect to `/recipes`.
- **Brand:** app-wide display rename `schlemmbot` → **SCHLEMMERai** (display strings only —
  repo name, `package.json`, infra untouched).
- **Register extras:** confirm-password field, show/hide password toggle, inline zod
  validation (shared client + server).
- **Post-auth redirect:** always `/recipes` (keep it simple; no `redirectTo` plumbing).

### What we reuse (no new shadcn installs, no new deps)

- shadcn primitives already vendored: `Card.*`, `Input`, `Label`, `Button`
  (`src/lib/components/ui/`).
- `@lucide/svelte` (already a dep) → `Eye` / `EyeOff` for the toggle.
- Better Auth API already wired: `auth.api.signInEmail` / `signUpEmail`
  (`src/lib/server/auth/index.ts`); `APIError` handling pattern already in both actions.
- i18n: `useI18n()` (`t()`) in components, `translate(locale, key)` server-side; en+de
  pairs in `src/lib/i18n/messages.ts` (a missing pair fails `bun run check`).

---

## Phase 1 — Homepage landing + SCHLEMMERai wordmark

**Why:** give the flow a front door and make the brand consistent before touching auth.

- **New** `src/lib/brand.ts` — single source `export const BRAND = 'SCHLEMMERai';`
  (avoids scattering the literal; used by landing, auth shell, nav).
- **`src/routes/+page.server.ts`** — replace the unconditional redirect with:
  `if (locals.user) throw redirect(307, '/recipes');` else return `{}` so the landing renders.
- **`src/routes/+page.svelte`** — replace the "never rendered" stub with a centered,
  mobile-first landing: `BRAND` wordmark, `t('landing_tagline')`, and two `Button`s —
  `<Button href="/login">` / `<Button variant="outline" href="/register">`.
- **`src/lib/components/nav/NavShell.svelte:18`** — swap the hardcoded `schlemmbot`
  span for `{BRAND}`.
- **i18n** (`messages.ts`, en+de): `landing_tagline`. Reuse existing `login_title` /
  `register_title` as the button labels.

**Manual test:** logged out → `/` shows the landing; click each button → `/login`,
`/register`. Logged in (seeded demo user) → `/` redirects to `/recipes`. Sidebar reads
SCHLEMMERai. `bun run check` passes (i18n + types).

---

## Phase 2 — Auth shell + restyled Login & Register

**Why:** fix the broken rendering and make both pages composed, accessible, cross-linked.

- **New** `src/routes/(auth)/+layout.server.ts` — redirect already-signed-in users out of
  the auth group: `if (locals.user) throw redirect(303, '/recipes');`.
- **New** `src/routes/(auth)/+layout.svelte` — centered shell wrapping `{@render children()}`
  in a `min-h-svh` flex container with a `max-w-sm` column and the `BRAND` wordmark above
  the card (so login/register share one consistent frame).
- **New** `src/lib/auth/PasswordInput.svelte` — wraps `Input` + an `Eye`/`EyeOff`
  toggle button that flips `type` between `password`/`text` (two consumers: login +
  register's two fields → promotion to `$lib` is justified per `ui-composition.md`).
  Forwards `name`, `id`, `required`, `minlength`; keeps the focus ring / aria-label
  (`t('auth_show_password')` / `auth_hide_password`).
- **Rewrite `(auth)/login/+page.svelte`** — `Card.Root` with `Card.Header`
  (`Card.Title` = `t('login_title')`), `Card.Content` form using `<Label for>` +
  `<Input id type="email" inputmode="email" required>` and `PasswordInput`, a full-width
  `Button type="submit"`, the existing `accountDeleted`/`form.error` messages restyled with
  `text-destructive` / `text-green-600`. Footer link: `t('login_no_account')` →
  `<a href="/register">`.
- **Rewrite `(auth)/register/+page.svelte`** — same card pattern; fields: name, email,
  password (`PasswordInput`, `minlength={8}`), confirm-password (`PasswordInput`). Footer
  link: `t('register_have_account')` → `<a href="/login">`.
- **i18n** (en+de): `login_no_account`, `register_have_account`, `register_confirm_password`,
  `auth_show_password`, `auth_hide_password`.

**Manual test:** at ~375px and ~1280px both pages show a centered card, no horizontal
scroll, 44px tap targets; toggle reveals/hides each password; cross-links navigate;
visiting `/login` while logged in → `/recipes`. Existing `layout-guard.test.ts` still green.

---

## Phase 3 — Shared zod validation (client + server)

**Why:** one source of truth for the rules, localized inline feedback, server still authoritative.

- **Extend `src/lib/schemas/account.ts`** (matches existing changePassword/delete style):
  - `loginInput` = `{ email: z.string().email(), password: z.string().min(1) }`.
  - `registerInput` = `{ name: z.string().min(1), email: z.string().email(),
    password: z.string().min(8), confirmPassword: z.string() }`
    with `.refine(d => d.password === d.confirmPassword, …)` on the confirm field.
  - Export inferred types.
- **Server actions** — `(auth)/login/+page.server.ts` and `register/+page.server.ts`:
  `safeParse` the formData with the schema; on failure `return fail(400, …)` before calling
  Better Auth. Keep the existing `APIError` → `fail(400)` path. Login keeps its locale
  reconciliation (`getForUser` + `setLocaleCookie`). Register still redirects to `/recipes`.
- **Client inline errors** — in each page, mirror the schema rules as `$state`/`$derived`
  field errors (validate on blur/submit, not in `$effect`), rendered under each field with
  `t()` messages; the submit button stays enabled but a failed parse shows messages
  (server remains the gate).
- **i18n** (en+de): `auth_email_invalid`, `auth_password_too_short`,
  `auth_passwords_no_match`, `auth_name_required`.

**Manual test:** submit bad email / 7-char password / mismatched confirm → localized
per-field errors, no network call needed to see them; bypassing the client (curl the form
action) still gets a 400. Register a fresh user → lands on `/recipes`, logged in.

---

## Verification (end-to-end)

1. `bun run check` — types + i18n completeness (missing en/de pair fails the build).
2. `bun test layout-guard` and `bun test user` — guard + user-page tests stay green.
3. Browser self-verify per `.agents/skills/playwright-cli/SKILL.md` (`bun run dev`):
   - Logged out: `/` landing → Register → create user → redirected to `/recipes`.
   - Log out (user page) → `/login` styled card → log back in.
   - Re-visit `/login` while authenticated → `/recipes`.
   - Toggle password visibility; check 375px + 1280px viewports.

## Out of scope (deferred)

`redirectTo` deep-link return, passkeys (ADR 0004 defers), email verification / password
reset, OAuth providers, rate limiting. Note any of these as a follow-up if wanted.

## Notes for the owner

- Per your workflow: pause after each phase for diff preview in VS Code Source Control
  before committing, one commit per phase.
- No teaching comments inline; collect the "why" (SvelteKit route groups, runes
  validation, Better Auth action flow) in the learning doc if wanted.
