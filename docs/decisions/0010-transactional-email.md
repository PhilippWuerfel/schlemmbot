# ADR 0010: Transactional Email

## Status

Accepted

## Context

The app needs to send transactional email for three flows: signup verification, email-change confirmation, and password reset. Today no email is sent — the privacy policy states this explicitly. Better Auth already provides the verification and change-email endpoints (mounted by `svelteKitHandler`) and the `Verification` table is in the application data contract. What is missing is the transport layer to actually deliver messages.

The app must remain fully runnable in agent/dev mode without external SaaS dependencies (golden rules). Production needs a real SMTP relay.

## Decision

Use **nodemailer over SMTP** as the mail transport. The provider is accessed as a plain SMTP host — swapping the four `SMTP_*` env vars moves to any SMTP provider with zero code change.

**Active provider: Scaleway Transactional Email (TEM)** — French (EU) host, GDPR-native, and it neither wraps/rewrites links nor tracks opens or clicks. Not wrapping links is a hard requirement, not a preference: a provider that rewrites links for click-tracking turns the single-use verify/change URL into a redirect through its own domain, which breaks the one-time token. Any future SMTP provider must satisfy this.

Any single-vendor HTTP SDK was rejected to avoid vendor lock-in. nodemailer is the de-facto Node mail library, well-maintained, and lives only under `src/lib/server/email/` so it never reaches the browser bundle.

### Transport selection

- **SMTP configured** (`SMTP_HOST` set): use `nodemailer.createTransport` with the SMTP credentials. Port 465 uses implicit TLS (`secure: true`); port 587 uses STARTTLS (`secure: false`) with `requireTLS`, so a stripped STARTTLS aborts the connection instead of sending credentials in plaintext.
- **SMTP not configured** (agent/dev default): use a console transport that logs the message to stdout. The verification URL is copy-pasteable from the server log. In **production** a missing `SMTP_HOST` fails at boot — silently falling back to the console would dump single-use verification links into the server log and deliver nothing.

Email HTML bodies escape all user-controlled values (signup name, requested new address) via `escape.ts` — the verification mail is sent to whatever address a registrant typed, so unescaped values would let anyone deliver crafted HTML from our domain to an arbitrary inbox.

### Module structure

```
src/lib/server/email/
  types.ts              # Mailer interface + EmailMessage (no nodemailer leak)
  escape.ts             # HTML-escapes user-controlled values in mail bodies
  index.ts              # single selection point: smtpMailer or consoleMailer (prod requires SMTP)
  transports/
    smtp.ts             # nodemailer SMTP transport
    console.ts          # stdout logging transport
  templates/
    verification.ts     # signup verification email
    change-email.ts     # email-change confirmation
    password-reset.ts   # password reset link (1h TTL; sessions revoked on reset)
```

The `Mailer` interface is the seam — no nodemailer types leak past `transports/smtp.ts`.

### Environment contract

| Variable | Purpose |
|----------|---------|
| `SMTP_HOST` | SMTP server hostname (unset = console transport) |
| `SMTP_PORT` | SMTP port (default: 587) |
| `SMTP_USER` | SMTP login username (**Scaleway: the Project ID**) |
| `SMTP_PASS` | SMTP password/key (**Scaleway: an IAM API *secret* key**, not the access key; the principal needs `TransactionalEmailFullAccess`) |
| `EMAIL_FROM` | Sender address on the verified domain (e.g. `"SCHLEMMERai <no-reply@schlemmerai.de>"`) |

Scaleway SMTP host is `smtp.tem.scaleway.com`, port `587` (STARTTLS). The sending domain must be verified via SPF/DKIM/DMARC DNS records (MX optional) before sends are accepted.

### Verification model

Better Auth drives the verification, change-email, and password-reset flows. The app supplies the transport (`mailer.send(...)`) and message bodies; Better Auth manages tokens, endpoints, and state. No custom token table or verification route is needed.

**Change email is two-step** (`sendChangeEmailConfirmation`): the current address must click a confirm link before the verify link is sent to the new address. This is preventive, not detective — a hijacked session alone cannot move the account, which matters because email control plus password reset would otherwise equal full takeover. Unverified current emails stay single-step (that inbox was never proven).

### Gating model

**Soft gate:** users sign in and use the app immediately after signup. Unverified users see a persistent "verify your email" banner with a resend button. `requireEmailVerification` is deliberately **not** set (that would be a hard gate blocking login).

The resend is throttled **server-side** (per-user in-memory cooldown in the remote function): direct `auth.api` calls bypass Better Auth's HTTP rate limiter, so the banner's client cooldown alone would leave sends unmetered.

## Consequences

- **Active provider is Scaleway TEM** (EU/France, GDPR-native, no link wrapping, no open/click
  tracking). Disclosed in the privacy policy §9 as an Art. 28 processor. The sending domain
  (`schlemmerai.de`) is authenticated via SPF/DKIM/DMARC.
- Agent/dev mode works without any email configuration — mail is logged to the console.
- Production requires five `SMTP_*` / `EMAIL_FROM` env vars.
- Switching SMTP provider is a config change, not a code change — provided the provider does
  not rewrite/wrap links (that would break single-use verify/change tokens).
- nodemailer is a new runtime dependency but is server-only (never in the browser bundle).
- The `Verification` table and adapter already exist — no DB migration needed.

## Related

- ADR 0004 (Better Auth — email verification and change-email are now enabled)
- ADR 0001 (runtime profiles — SMTP is a production concern; agent/dev use console transport)
- `docs/agent-rules/auth-security.md`
