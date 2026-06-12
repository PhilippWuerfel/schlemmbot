# Plan: Password reset + account-takeover hardening

## Context

ADR 0010 gave the app a mailer and two email flows (signup verification, change email).
A security pass over what that enables found three gaps — all verified against the
installed `better-auth@1.6.16` source, not just docs:

1. **Password change does not evict a hijacker.** `changePassword` never passes
   `revokeOtherSessions`, so a stolen session survives the very "change your password
   immediately" advice our own security alert gives. (Django analogy: Django rotates the
   session auth hash on password change and kills other sessions for free; Better Auth
   makes both opt-in.)
2. **No password reset flow exists** — and now that the mailer exists it is cheap to add
   (Better Auth ships `/request-password-reset` + `/reset-password` with anti-enumeration
   built in; we supply the template and two pages).
3. **Adding reset turns single-step change-email into a takeover chain.** `changeEmail`
   needs only a session — no password. Today that is bounded; with reset it is not:
   hijacked session → change email (the verify link goes to the **attacker's** new
   address) → password reset to that address → attacker owns the password and can delete
   the account. The old inbox gets only a no-action detective alert. Better Auth's
   two-step flow (`sendChangeEmailConfirmation`: the **old** inbox must click a confirm
   link before any mail reaches the new address) breaks the chain.

One trap to avoid repeating: server-side `auth.api.*` calls bypass Better Auth's HTTP
rate limiter (the resend-button lesson). `requestPasswordReset` is unauthenticated and
takes an **arbitrary** email, so a naive form action is an email-bombing / quota-burn
vector — it needs our own server-side throttle.

### Locked decisions (owner)

- **Two-step change email replaces the detective alert.** The alert template is dropped;
  the old-inbox confirmation mail is the notification, with teeth.
- **Email-confirmed account deletion stays out of scope** — documented below as a future
  option, not built now.
- Sessions are revoked on password change (`revokeOtherSessions`) and on password reset
  (`revokeSessionsOnPasswordReset`).

---

## Phase 1 — evict other sessions on password change

- `(app)/user/+page.server.ts` `changePassword`: add `revokeOtherSessions: true` to the
  `auth.api.changePassword` body. One line; Better Auth keeps the current session and
  deletes the rest.
- Tests (`page.server.test.ts`, new `changePassword` suite): 401 unauthenticated;
  forwards `{ currentPassword, newPassword, revokeOtherSessions: true }`; `APIError` →
  fail(400).

**Manual test:** sign in from two browsers; change the password in one → the other is
signed out on its next navigation.

---

## Phase 2 — password reset

**Config** (`src/lib/server/auth/index.ts`, inside `emailAndPassword`):

```ts
emailAndPassword: {
  enabled: true,
  sendResetPassword: async ({ user, url }, request) => {
    const locale = resolveLocale(request?.headers.get('accept-language') ?? null);
    await mailer.send(renderPasswordResetEmail(user, url, locale));
  },
  resetPasswordTokenExpiresIn: 60 * 60, // 1h — Better Auth's default, made explicit
  revokeSessionsOnPasswordReset: true   // a reset proves inbox control, not session control
}
```

- **New template** `src/lib/server/email/templates/password-reset.ts` — mirrors
  `verification.ts` (de/en, values escaped via `escape.ts`); copy: link valid 1 hour,
  "didn't request this? ignore this mail — your password is unchanged."
- **New** `src/lib/server/throttle.ts` — the in-memory cooldown map generalized from
  `verification.remote.ts` (which is refactored to use it). Forgot-password throttles on
  two keys: `ip:<addr>` and `email:<addr>`.
- **Routes** (in the `(auth)` group, public):
  - `/forgot-password` — email form → action: throttle → `auth.api.requestPasswordReset({
    body: { email, redirectTo: '/reset-password' } })` → **always** the same generic
    "if an account exists, we sent a link" message. Better Auth already returns success
    for unknown emails; the UI must not differ either (anti-enumeration).
  - `/reset-password` — reads `?token=`; new-password + confirm form (reuse the password
    policy from `changePasswordInput`) → `auth.api.resetPassword({ body: { newPassword,
    token } })` → redirect `/login?reset=1`. Invalid/expired token → fail(400) with a
    localized message and a link back to `/forgot-password`.
- **Login page:** "Forgot password?" link; success note after `?reset=1`.
- **i18n** (en+de): `forgot_password_title`, `forgot_password_submit`,
  `forgot_password_sent`, `reset_password_title`, `reset_password_submit`,
  `reset_invalid_token`, `login_forgot_password`, `login_reset_done`.
- **Docs/legal:** privacy §9 (de/en) gains password-reset mails; ADR 0010 un-defers
  password reset; ADR 0004 notes the flow is enabled.
- **Tests:** forgot-password action (throttled second call → 429; unknown email returns
  the same success as a known one — mocked auth), reset-password action (bad input → 400,
  invalid token → 400, success → redirect).

**Manual test (console transport):** request a reset → link printed; set a new password →
redirected to login, old password rejected, new one works, the other browser's session is
dead. An unknown email shows the identical success message.

---

## Phase 3 — two-step change email (drop the alert)

- `src/lib/server/auth/index.ts` `user.changeEmail`: add a `sendChangeEmailConfirmation`
  hook → new template `renderChangeEmailConfirmation(user, newEmail, url, locale)`, sent
  to the **current** address with the confirm link ("confirm moving this account to X";
  "wasn't you? reset your password" — meaningful now that Phases 1–2 evict sessions).
  After the old inbox confirms, Better Auth sends the verify link to the **new** address
  through the existing `sendVerificationEmail` callback (verified in the 1.6.16 source).
- Remove `renderEmailChangeAlert` and its best-effort send in the `changeEmail` action
  (+ the alert-specific tests). The action shrinks to validate → `auth.api.changeEmail`.
- **UI copy branches on `data.emailVerified`:** verified → "confirm from your current
  inbox first"; unverified → "check the new address's inbox" (Better Auth applies the
  two-step flow only when the current email is verified — an unverified inbox was never
  proven, so single-step there is acceptable).
- **Docs:** ADR 0010 change-email section describes the two-step flow; the email-verif
  plan's "deferred alternative" note becomes the implemented state.

**Manual test:** verified user requests a change → exactly one mail, to the **old**
inbox; clicking it triggers the verify mail to the **new** inbox; clicking that applies
the change (User page shows the new, verified address). An unverified user gets the
single-step mail to the new address only.

---

## Out of scope (documented options)

- **Email-confirmed account deletion (Phase 4 — deferred by owner decision).** Design for
  when it's wanted: keep the password field, verify it via `auth.api.verifyPassword`
  (exists in 1.6.16, server scope), then call `auth.api.deleteUser` **without** the
  password so `user.deleteUser.sendDeleteAccountVerification` fires (new template;
  `deleteTokenExpiresIn` default 24h); deletion completes only from the emailed link, and
  Better Auth removes the user + all sessions. Key gotcha verified in source: passing a
  password to `deleteUser` short-circuits to immediate deletion and skips the email
  branch entirely — hence the separate `verifyPassword` step. UI copy changes from
  "deleted" to "check your inbox to confirm deletion".
- **Soft-delete grace period + purge job** — the gold standard against malicious
  deletion, but real new machinery (flag, cron, restore path); revisit post-MVP.
  Recovery today = VPS database backups (vps-infra).
- **Broad app-wide rate limiting** — the two self-throttled mail buttons stay the only
  metered paths for now.

## Verification (end-to-end)

1. `bun run check` — types + i18n completeness.
2. `bun test src/lib/remote-functions src/routes` — existing + new action tests green.
3. Browser self-verify per phase (console transport): the three manual tests above.
4. `bun run docs:check` after the ADR/privacy edits.
