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

## Consequences

- Agent/dev mode works without any email configuration — mail is logged to the console.
- Production requires five `SMTP_*` / `EMAIL_FROM` env vars.
- Switching from Brevo to another SMTP provider is a config change, not a code change.
- nodemailer is a new runtime dependency but is server-only (never in the browser bundle).
- The `Verification` table and adapter already exist — no DB migration needed.

## Related

- ADR 0004 (Better Auth — email verification and change-email are now enabled)
- ADR 0001 (runtime profiles — SMTP is a production concern; agent/dev use console transport)
- `docs/agent-rules/auth-security.md`
