# ADR 0010: Transactional Email

## Status

Accepted

## Context

The app needs to send transactional email for two flows: signup verification and email-change confirmation. Today no email is sent — the privacy policy states this explicitly. Better Auth already provides the verification and change-email endpoints (mounted by `svelteKitHandler`) and the `Verification` table is in the Prisma Next contract. What is missing is the transport layer to actually deliver messages.

The app must remain fully runnable in agent/dev mode without external SaaS dependencies (golden rules). Production needs a real SMTP relay.

## Decision

Use **nodemailer over SMTP** as the mail transport. Brevo is the initial provider but is accessed as a plain SMTP host — swapping the four `SMTP_*` env vars moves to any SMTP provider with zero code change.

The `@getbrevo/brevo` HTTP SDK was rejected to avoid vendor lock-in. nodemailer is the de-facto Node mail library, well-maintained, and lives only under `src/lib/server/email/` so it never reaches the browser bundle.

### Transport selection

- **SMTP configured** (`SMTP_HOST` set): use `nodemailer.createTransport` with the SMTP credentials. Port 465 uses implicit TLS (`secure: true`); port 587 uses STARTTLS (`secure: false`).
- **SMTP not configured** (agent/dev default): use a console transport that logs the message to stdout. The verification URL is copy-pasteable from the server log.

### Module structure

```
src/lib/server/email/
  types.ts              # Mailer interface + EmailMessage (no nodemailer leak)
  index.ts              # single selection point: smtpMailer or consoleMailer
  transports/
    smtp.ts             # nodemailer SMTP transport
    console.ts          # stdout logging transport
  templates/
    verification.ts     # signup verification email (Phase 2)
    change-email.ts     # email-change confirmation (Phase 4)
```

The `Mailer` interface is the seam — no nodemailer types leak past `transports/smtp.ts`.

### Environment contract

| Variable | Purpose |
|----------|---------|
| `SMTP_HOST` | SMTP server hostname (unset = console transport) |
| `SMTP_PORT` | SMTP port (default: 587) |
| `SMTP_USER` | SMTP login username |
| `SMTP_PASS` | SMTP password/key (Brevo SMTP key, not account password) |
| `EMAIL_FROM` | Sender address (e.g. `"SCHLEMMERai <no-reply@domain>"`) |

### Verification model

Better Auth drives the verification and change-email flows. The app supplies the transport (`mailer.send(...)`) and message bodies; Better Auth manages tokens, endpoints, and state. No custom token table or verification route is needed.

### Gating model

**Soft gate:** users sign in and use the app immediately after signup. Unverified users see a persistent "verify your email" banner with a resend button. `requireEmailVerification` is deliberately **not** set (that would be a hard gate blocking login).

### Provider constraint: Brevo wraps transactional links (UNRESOLVED — 2026-06-12)

Brevo rewrites every `<a href>` in transactional mail to route through its **click-tracking
redirect domain** (a garbled shared host, e.g. `jjiafga.r.af.d.se`) so it can count clicks.
For our single-use auth links this **breaks the verify/change-email button**: clicking it
lands on the broken Brevo redirect instead of `schlemmerai.de`. Verified 2026-06-12 — the
*button* fails, but the **raw URL** (the plain-text / `<code>` fallback our templates include,
which Brevo does *not* wrap) opens and verifies correctly. So the templates and Better Auth
flow are correct; the wrapper is the fault.

**Brevo SMTP cannot disable link wrapping.** It is a known, long-standing limitation — Brevo
keeps wrapping on for transactional SMTP ("platform security / fraud prevention"); only
*campaigns* can turn it off. The `Anonymes E-Mail-Tracking` toggle (Settings → Transactional →
Tracking) only decouples clicks from contacts; it does not stop wrapping. Copy-pasting the raw
link is a developer workaround only — real users click the button, so this **must be fixed
before relying on Brevo for production auth mail**.

Deferred fix options (decision postponed; not yet chosen):

1. **Switch transport** to a transactional-first provider that does not wrap links by default
   (Resend / Postmark / Amazon SES). This is an `SMTP_*` env-var change only — the whole point
   of the provider-agnostic seam — and fixes all current + future auth mail (incl. deferred
   password reset). Needs a new provider account + domain verification.
2. **Branded tracking domain** in Brevo (e.g. `link.schlemmerai.de`): links stay wrapped but
   redirect through our own subdomain with valid TLS instead of the garbled shared host.
   DNS-only, but still trusts a redirect on a single-use security token.

## Consequences

- **Brevo is not production-ready for auth mail as-is** — its mandatory transactional link
  wrapping breaks single-use verify/change links (see constraint above). Resolve via a
  transport swap or branded tracking domain before launch.
- Agent/dev mode works without any email configuration — mail is logged to the console.
- Production requires five `SMTP_*` / `EMAIL_FROM` env vars.
- Switching from Brevo to another SMTP provider is a config change, not a code change.
- nodemailer is a new runtime dependency but is server-only (never in the browser bundle).
- The `Verification` table and adapter already exist — no DB migration needed.

## Related

- ADR 0004 (Better Auth — email verification and change-email are now enabled)
- ADR 0001 (runtime profiles — SMTP is a production concern; agent/dev use console transport)
- `docs/agent-rules/auth-security.md`
