# Plan: Email verification + email change (Scaleway SMTP)

## Context

Today the app sends **no email at all** and no address is ever proven to belong to
the person who typed it:

- **Signup never verifies.** `auth.api.signUpEmail` creates the user with
  `emailVerified: false` and immediately opens a session (`(auth)/register/+page.server.ts`).
  The `User.emailVerified` column exists but nothing ever flips it to `true`.
- **No mailer.** There is no SMTP/email code, no email env vars, and no dependency
  for sending mail. Privacy policy §9 literally states *"The app sends no verification,
  marketing, or password-reset emails."* (`src/lib/content/legal/privacy.ts:170`).
- **Email is immutable.** The User settings page (`(app)/user/+page.svelte`) shows the
  address read-only; there is no way to change it.

**Goal:** prove ownership of a user's email on signup, and let a signed-in user change
their email with the new address verified before it takes effect — using **Scaleway
Transactional Email as a plain SMTP host** behind a provider-agnostic mailer, with the app still fully runnable
in agent/dev mode (no external SaaS, per the golden rules).

> Django analogy: this is Django's `send_mail` + a `default_token_generator` verification
> view, except Better Auth already owns the token table and the verify/change endpoints —
> we only supply the *transport* (`EMAIL_BACKEND`) and the message bodies, then turn the
> feature flags on.

### Why this is small: Better Auth already does the hard part

We use Better Auth (ADR 0004). It has **built-in** email-verification and change-email
flows backed by the `Verification` table that is *already* in our contract
(`src/prisma/contract.prisma`) and already handled by our Prisma Next adapter
(`adapter.ts` maps the `verification` model). Its endpoints are mounted automatically by
`svelteKitHandler` in `src/hooks.server.ts` — so `GET /api/auth/verify-email?token=…`
and the change-email endpoints exist the moment we enable them. **No new route files and
no DB migration are required for the core flow.** What's missing is only:

1. a way to actually *send* the mail (the mailer), and
2. the config flags + message bodies, and
3. the soft-gate UI (a "verify your email" banner + resend) and the change-email form.

### Locked decisions (from owner)

- **Gating model: soft gate + reminder.** Users sign in and use the app right after
  signup; an unverified user sees a persistent "please verify" banner with a resend
  button. We do **not** set Better Auth's `requireEmailVerification` (that would block
  login — a hard gate). Verification is still mandatory before an *email change* applies.
- **Transport: `nodemailer` over SMTP.** Scaleway TEM is just SMTP credentials
  (`smtp.tem.scaleway.com:587`, STARTTLS). Provider-agnostic — swapping the four `SMTP_*` vars
  moves to any other SMTP host with zero code change. (Avoids vendor lock-in; single-vendor
  HTTP SDKs rejected for that reason.) Scaleway is EU/France-hosted and does **not** wrap/rewrite
  links or track opens/clicks — required so the single-use verify/change link is delivered intact.
  `nodemailer` is the de-facto Node mail library, maintained, and lives only under
  `src/lib/server/**` so it never reaches the browser; runs fine under our `adapter-node` build.
- **Existing users: require everyone to verify** (no grandfather backfill). Current rows
  keep `emailVerified=false` and get the banner. *Exception:* the **dev/agent demo
  fixture** is marked verified by the seed (it's a regenerated fixture representing an
  already-onboarded user, not a real signup) so the demo login stays clean.

### What we reuse (and what's new)

- **Reuse:** Better Auth instance (`src/lib/server/auth/index.ts`), the `Verification`
  table + adapter, `svelteKitHandler` endpoint mounting, the form-action + zod + i18n
  conventions (`changePassword` action in `(app)/user/+page.server.ts`,
  `src/lib/schemas/account.ts`), `translate()`/`t()` i18n, shadcn `Card/Input/Label/Button`.
- **New dependency:** `nodemailer` (+ `@types/nodemailer` dev). One runtime dep.
- **New code:** a `src/lib/server/email/` module (transport seam + templates); Better Auth
  config additions; a banner component + resend action; a change-email form + action.
- **i18n boundary (ADR 0007 + house rule):** UI chrome (banner text, buttons, form labels,
  toasts) goes in `messages.ts` as `t()` keys. The **email bodies are long-form static
  content** → they live as localized content modules under `email/templates/` (like
  `src/lib/content/legal/`), *not* in `messages.ts`.

---

## Phase 1 — Provider-agnostic mailer (nodemailer + Scaleway SMTP, console in dev)

**Why:** establish the transport seam first, in isolation, so later phases just call
`mailer.send(...)`. Keeps the app runnable in agent mode (console transport, no SaaS).

**Step 0 — dependency:** `bun add nodemailer` ; `bun add -d @types/nodemailer`.

**`src/lib/server/email/types.ts`** (the seam — no nodemailer leak past this):

```ts
export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string; // always include a plain-text part (deliverability + non-HTML clients)
}

export interface Mailer {
  send(msg: EmailMessage): Promise<void>;
}
```

**`src/lib/server/email/transports/smtp.ts`** (Scaleway = plain SMTP; the `secure` flag is
the classic gotcha — `true` only for implicit-TLS port 465, `false` for STARTTLS port 587):

```ts
import nodemailer from 'nodemailer';
import type { Mailer } from '../types';

const port = Number(process.env['SMTP_PORT'] ?? 587);

// Created at module load; only ever imported when SMTP_HOST is set (see index.ts).
const transporter = nodemailer.createTransport({
  host: process.env['SMTP_HOST'],
  port,
  secure: port === 465, // 465 = implicit TLS; 587 = STARTTLS (Scaleway uses 587)
  auth: {
    user: process.env['SMTP_USER'], // Scaleway: Project ID
    pass: process.env['SMTP_PASS']  // Scaleway: IAM API secret key (NOT the access key)
  }
});

export const smtpMailer: Mailer = {
  async send({ to, subject, html, text }) {
    await transporter.sendMail({ from: process.env['EMAIL_FROM'], to, subject, html, text });
  }
};
```

**`src/lib/server/email/transports/console.ts`** (agent/dev: no SaaS, link is
copy-pasteable from the server log):

```ts
import type { Mailer } from '../types';

export const consoleMailer: Mailer = {
  async send({ to, subject, text }) {
    console.log(`\n📧 [console mailer]\n  To: ${to}\n  Subject: ${subject}\n${text}\n`);
  }
};
```

**`src/lib/server/email/index.ts`** (single selection point; mirrors how `auth/index.ts`
reads `process.env`):

```ts
import type { Mailer } from './types';
import { consoleMailer } from './transports/console';
import { smtpMailer } from './transports/smtp';

// Real SMTP only when configured; otherwise log to console (agent/dev stay SaaS-free).
export const mailer: Mailer = process.env['SMTP_HOST'] ? smtpMailer : consoleMailer;
```

**`.env.example`** — add this block (the only provider-facing config the code reads). Leaving
`SMTP_HOST` unset = console transport, so agent/dev need nothing here:

```env
# --- Email / transactional mail (ADR 0010) ---
# Unset SMTP_HOST -> console transport (agent/dev; mail is logged, not sent).
# Set all four to send via Scaleway TEM. SMTP_USER = Project ID; SMTP_PASS = IAM API secret key.
SMTP_HOST=smtp.tem.scaleway.com
SMTP_PORT=587
SMTP_USER=                       # Scaleway Project ID
SMTP_PASS=                       # Scaleway IAM API secret key
EMAIL_FROM="SCHLEMMERai <no-reply@schlemmerai.de>"
```

**ADR `docs/decisions/0010-transactional-email.md`** — records: nodemailer+SMTP over a
single-vendor SDK (provider-agnostic), console transport for agent/dev, the env contract above,
and that Better Auth (not a custom token table) drives verification. Link it from
`AGENTS.md` "Ask First" (email/runtime-profile behavior) and ADR 0004.

**Manual test:** in agent mode (no `SMTP_*`), Phase 2's signup prints the message + URL to
the server console. With your Scaleway `SMTP_*` filled in, the same send lands in a real inbox
(check the Scaleway TEM dashboard / Cockpit logs if it doesn't). `bun run check` passes.

---

## Phase 2 — Turn on signup verification (soft gate) + email templates

**Why:** make every new signup send a verification mail and let the link mark the address
verified — without blocking login.

- **`src/lib/server/auth/index.ts`** — add to the `betterAuth({...})` config:
  ```ts
  // imports to add at top of the file:
  //   import { mailer } from '$lib/server/email';
  //   import { renderVerificationEmail } from '$lib/server/email/templates/verification';
  //   import { resolveLocale } from '$lib/i18n/locales';
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,   // already signed in under soft gate; harmless
    expiresIn: 60 * 60 * 24,             // 24h token TTL
    // Better Auth passes the original request as the 2nd arg -> use it for locale.
    sendVerificationEmail: async ({ user, url }, request) => {
      const locale = resolveLocale(request?.headers.get('accept-language'));
      await mailer.send(renderVerificationEmail(user, url, locale));
    }
  }
  // NOTE: deliberately NOT setting emailAndPassword.requireEmailVerification
  // (that is the hard gate the owner declined).
  ```
- **New `src/lib/server/email/templates/verification.ts`** — pure function, no I/O,
  returns an `EmailMessage`. Long-form de/en content lives **here**, not in `messages.ts`.
  Concrete skeleton (the change-email template in Phase 4 mirrors this shape):

  ```ts
  import type { EmailMessage } from '../types';
  import type { Locale } from '$lib/i18n/locales';

  // Reuse the imprint operator block (keep it in sync with the legal content module).
  const FOOTER = 'SCHLEMMERai · Philipp Würfel · pwuerfel.dev@mailbox.org';

  export function renderVerificationEmail(
    user: { name?: string | null; email: string },
    url: string,           // Better Auth's link: /api/auth/verify-email?token=…&callbackURL=/recipes
    locale: Locale
  ): EmailMessage {
    const de = locale === 'de';
    const name = user.name ?? '';
    const subject = de ? 'Bestätige deine E-Mail-Adresse' : 'Confirm your email address';
    const cta = de ? 'E-Mail bestätigen' : 'Verify email';
    const intro = de
      ? 'bitte bestätige deine E-Mail-Adresse über diesen Link (24 Stunden gültig):'
      : 'please confirm your email address via this link (valid for 24 hours):';
    const fallback = de ? 'Falls der Button nicht funktioniert:' : "If the button doesn't work:";

    const text = `${de ? 'Hallo' : 'Hi'} ${name},\n\n${intro}\n${url}\n\n— ${FOOTER}`;
    const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#1a1a1a">
      <h2 style="margin:0 0 16px">SCHLEMMERai</h2>
      <p>${de ? 'Hallo' : 'Hi'} ${name},</p>
      <p>${intro}</p>
      <p><a href="${url}" style="display:inline-block;padding:12px 20px;background:#16a34a;color:#fff;border-radius:8px;text-decoration:none">${cta}</a></p>
      <p style="color:#555;font-size:14px">${fallback}<br><code>${url}</code></p>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
      <p style="color:#888;font-size:12px">${FOOTER}</p>
    </body></html>`;

    return { to: user.email, subject, html, text };
  }
  ```

  Better Auth's `url` already targets `/api/auth/verify-email?token=…&callbackURL=/recipes`
  (mounted by `svelteKitHandler`) — no route to add. `resolveLocale` already exists
  (`src/lib/i18n/locales.ts`, used in `hooks.server.ts`).
- **`scripts/seed-recipes.mjs`** — after the demo `signUpEmail`, mark the fixture verified:
  `await db.orm.User.where(u => u.email.eq(DEMO_ACCOUNT.email)).update({ emailVerified: true })`
  (the locked demo exception; keeps the demo login banner-free).

**Manual test (agent mode):** register a fresh user → console prints the verification mail
+ URL; before clicking, `locals.user.emailVerified` is `false` but the user is logged in and
can use the app (soft gate). Open the URL → redirected to `/recipes`, and re-loading shows
`emailVerified=true`. Re-seed → demo user logs in already verified. `bun run check` passes.

---

## Phase 3 — "Verify your email" banner + resend (the soft-gate UX)

**Why:** the soft gate needs a visible, persistent nudge and a one-click resend, since we
don't block anything.

- **Expose the flag:** `src/hooks.server.ts` already puts the Better Auth user on
  `event.locals.user`, which carries `emailVerified`. Surface it to the app shell via the
  `(app)/+layout.server.ts` load (return `emailVerified: locals.user?.emailVerified ?? true`).
- **Resend = a remote function, NOT a page action.** The banner lives in the global
  `(app)` layout, so it must trigger from *any* page without navigating. A page action on
  `user/+page.server.ts` would post to whatever page is current (`/recipes`, `/inventory`)
  and 404. Use the established submit-and-stay seam instead.

  **New `src/lib/remote-functions/verification.remote.ts`** (mirrors `preferences.remote.ts`):

  ```ts
  import { command, getRequestEvent } from '$app/server';
  import { auth } from '$lib/server/auth';
  import { requireUser } from '$lib/server/auth/requireUser';

  // No input: resends to the signed-in user's own address. requireUser() = 401 guard.
  export const resendVerification = command(async () => {
    const user = requireUser();
    await auth.api.sendVerificationEmail({
      body: { email: user.email },
      headers: getRequestEvent().request.headers
    });
  });
  ```

- **New `src/lib/components/EmailVerifyBanner.svelte`** — rendered in `(app)/+layout.svelte`
  only when `!data.emailVerified`. The ~60s cooldown is the abuse guard (see below):

  ```svelte
  <script lang="ts">
    import { resendVerification } from '$lib/remote-functions/verification.remote';
    import { useI18n } from '$lib/i18n/context.svelte';
    const { t } = useI18n();
    let cooldown = $state(0);
    async function resend() {
      if (cooldown > 0) return;
      await resendVerification();
      cooldown = 60;
      const id = setInterval(() => { if (--cooldown <= 0) clearInterval(id); }, 1000);
    }
  </script>

  <div class="flex items-center gap-3 border-b bg-amber-50 px-4 py-2 text-sm text-amber-900">
    <span>{t('verify_banner_text')}</span>
    <button onclick={resend} disabled={cooldown > 0}
            class="underline underline-offset-2 disabled:opacity-50">
      {cooldown > 0 ? t('verify_banner_sent') : t('verify_banner_resend')}
    </button>
    <span class="text-amber-700/70">{t('verify_banner_refresh')}</span>
  </div>
  ```

  In `(app)/+layout.svelte`: `{#if !data.emailVerified}<EmailVerifyBanner />{/if}` above the
  page content.

- **Abuse guard on the resend button (do it now, not "later").** A naked one-click resend
  is a mailbox-spam / provider-quota vector even though it only ever mails the *signed-in*
  user's own address. Minimum bar: (a) the ~60s client cooldown above; (b) a server-side
  per-user cooldown inside the remote function — Better Auth's `rateLimit` only guards its
  HTTP routes, and direct `auth.api` calls bypass it, so the server check must be ours.
  (Broader app-wide rate-limiting stays deferred — this one button doesn't.)
- **i18n** — add these en+de pairs to `messages.ts` (`bun run check` fails on a missing one):

  | key | en | de |
  |---|---|---|
  | `verify_banner_text` | Please verify your email address. | Bitte bestätige deine E-Mail-Adresse. |
  | `verify_banner_resend` | Resend email | E-Mail erneut senden |
  | `verify_banner_sent` | Email sent — check your inbox | E-Mail gesendet — sieh in deinem Postfach nach |
  | `verify_banner_refresh` | Already verified? Reload the page. | Schon bestätigt? Lade die Seite neu. |

> Cross-device caveat (honest): if the user clicks the verify link on a phone while the
> desktop app is open, the desktop banner clears only on the next navigation (the layout
> re-reads `emailVerified` per load), not live. Acceptable for MVP; no websocket/poll.

**Manual test:** unverified user sees the banner across app pages; "Resend" (from
`/recipes`, not just `/user`) prints a new mail to the console (or inbox), the button goes
to a ~60s cooldown showing the sent state; after verifying + refresh the
banner is gone. Verified/demo user never sees it.

---

## Phase 4 — Change email (verified before it takes effect)

**Why:** let a signed-in user move to a new address, proving the new address first,
without a confusing multi-inbox dance.

**Flow: single-step verify-new + alert-old.** Requesting a change sends **one** verification
link to the **new** address; clicking it applies *and* verifies the change in a single step
(Better Auth's `change-email-verification` branch). Separately, the **current** address gets a
no-action security alert that a change was requested — a detective control so a hijacked
session can't move the account silently (Better Auth only mails the new address).

- **`src/lib/server/auth/index.ts`** — enable change-email with **no** confirmation hook, so a
  verified user's change goes straight to a `sendVerificationEmail` on the new address (reusing
  the Phase 2 callback + `renderVerificationEmail`):
  ```ts
  user: {
    deleteUser: { enabled: true },           // existing
    changeEmail: { enabled: true }
  }
  ```
  We rely on `auth.api.changeEmail` rather than writing `User.email` ourselves (keeps the
  unique-email + token invariants in one place).
- **`src/lib/server/email/templates/change-email.ts`** — `renderEmailChangeAlert(user, newEmail,
  locale)`, same branded/footer style but **no link**, `to: user.email` (the current address).
  Copy: a change to `newEmail` was requested, takes effect only once the new address is
  confirmed, "wasn't you? sign in and change your password." Localized de/en here (long-form).
- **Schema:** add to `src/lib/schemas/account.ts` (mirrors the existing validators):
  ```ts
  export const changeEmailInput = z.object({ newEmail: z.email('auth_email_invalid') });
  export type ChangeEmailInput = z.infer<typeof changeEmailInput>;
  ```
- **Action:** add `changeEmail` to `(app)/user/+page.server.ts`, alongside `changePassword`
  — same shape (session re-check → `safeParse` → Better Auth → `APIError` → `fail`), then a
  best-effort alert to the address captured *before* the change:
  ```ts
  const currentEmail = locals.user.email;     // capture before the change
  try {
    await auth.api.changeEmail({
      body: { newEmail: parsed.data.newEmail, callbackURL: '/user' },
      headers: request.headers
    });
  } catch (error) {
    if (error instanceof APIError) return fail(400, { emailError: error.message });
    throw error;
  }
  try {
    await mailer.send(renderEmailChangeAlert({ name: locals.user.name, email: currentEmail }, parsed.data.newEmail, locals.locale));
  } catch (mailError) {
    console.error('Failed to send email-change alert to current address', mailError);
  }
  return { emailChangeRequested: true };
  ```
  A mail failure logs but never fails the request (the change itself already succeeded). Add
  `changeEmailInput` to the `$lib/schemas/account` import, plus `mailer` and
  `renderEmailChangeAlert`.
- **UI:** in `(app)/user/+page.svelte`, turn the read-only email into a small "Change email"
  `Card` form — current email shown, `<Input name="newEmail" type="email" required>`,
  `<Button>` posting `?/changeEmail`. Render `form?.emailError` (destructive) and a
  `form?.emailChangeRequested` success note (`change_email_check_inbox`), styled like the
  existing change-password block.
- **i18n (en+de, `messages.ts`):** `change_email_title`, `change_email_current`,
  `change_email_new_label`, `change_email_submit`, `change_email_check_inbox`.

**Manual test:** signed-in verified user requests a new email → console/inbox shows **two**
mails: a *verification link* to the **new** address and a *security alert* (no link) to the
**current** address. The address does **not** change until the new-address link is clicked;
after clicking, the User tab shows the new address (verified). A duplicate/taken email returns
a localized `fail(400)` (anti-enumeration: Better Auth returns success without mailing, but the
alert still sends).

### Alternative (deferred): Better Auth's two-step confirmation

Better Auth's *documented* default for a verified email is a **two-step** flow: set
`sendChangeEmailConfirmation` (link sent to `user.email`) so the user first clicks a **confirm**
link in the **old** inbox, which then triggers the **verify** link to the **new** inbox. This
*prevents* silent takeover (an attacker needs the old inbox too) at the cost of two clicks
across two inboxes. We chose single-step + alert for simplicity — the GitHub/Google pattern of
verify-new + notify-old, which *detects* rather than *prevents*. To switch later: re-add the
`sendChangeEmailConfirmation` hook in `auth/index.ts` and give `change-email.ts` a second
link-bearing template; the old-address alert can stay (defence in depth) or be dropped.

---

## Cross-cutting: docs & legal (do alongside, not a separate phase)

- **Privacy policy** (`src/lib/content/legal/privacy.ts`) — rewrite §9 "No emails": we now
  send **transactional** email (account verification + email-change confirmation) via Scaleway
  as processor; no marketing. Add Scaleway to any sub-processor list and state the legal basis
  (Art. 6(1)(b) — contract performance). Both de/en. (House rule: legal copy stays in the
  content module, not `messages.ts`.)
- **ADR 0004** — note that email verification + change-email are now enabled (soft gate),
  and link the new email ADR.

---

## Verification (end-to-end)

1. `bun run check` — types + i18n completeness (a missing en/de pair fails the build).
2. `bun test` for the touched areas — at minimum the `user` page action tests and
   `register` action test stay green; add cases for the new `resendVerification` /
   `changeEmail` actions (unauthenticated → 401, bad input → 400).
3. Browser self-verify (`.agents/skills/playwright-cli/SKILL.md`, `bun run dev`, console
   transport): register → banner shows → open console URL → banner clears; resend works;
   change email → open the new-address verify link → address updates and is verified, and the
   old-address security alert is logged.
4. Optional once Scaleway creds exist: set `SMTP_*` and confirm real delivery to an inbox
   (check the Scaleway TEM dashboard for the transactional send).

## Implemented transport: Scaleway Transactional Email

The mailer sends through **Scaleway TEM** (EU/France, GDPR-native; does not wrap/rewrite links or
track opens/clicks — required so the single-use verify/change link is delivered intact). Config
(ADR 0010): host `smtp.tem.scaleway.com:587`, `SMTP_USER` = Project ID, `SMTP_PASS` = an IAM API
*secret* key whose principal has `TransactionalEmailFullAccess`; sending domain `schlemmerai.de`
authenticated via SPF (`include:_spf.tem.scaleway.com`) + DKIM + DMARC (MX optional). Privacy
policy §9 discloses Scaleway as an Art. 28 processor.

## Out of scope (deferred — MVP boundary)

- **Password reset by email** (`forgotPassword`/`resetPassword`) — same mailer makes it a
  small follow-up; not requested now.
- **Hard gate** (`requireEmailVerification`) and unverified-user cleanup job.
- **Broad app-wide rate-limiting** is deferred — but note the resend button ships with a
  client cooldown + a server-side per-user cooldown (Phase 3), so it is *not* left bare.
- Provider HTTP SDKs / managed templates, marketing email, multiple `from` identities,
  bounce/complaint handling.

## Notes for the owner

- **No DB migration** is needed for the core (column + `Verification` table already exist);
  the only data touch is the demo-seed verified flag.
- Per your workflow: I'll pause after each phase for a Source-Control diff preview before
  committing, one commit per phase, with the manual-test steps above in each phase report.
- **Ask-First reached:** this enables auth-config behavior (verification/change) and adds a
  runtime-profile dependency (SMTP) — both are "Ask First" items in `AGENTS.md`; the locked
  decisions above are that sign-off, and the new ADR will record them.
- The "why" (Better Auth's verification/change endpoints, the transport seam, soft vs. hard
  gate) can go in the learning doc rather than inline comments, if you want it.
