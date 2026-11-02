# ADR 0004: Better Auth Authentication

## Status

Accepted

## Context

The application uses a flat user model: individual users register for their own accounts and each user owns their own data. There are no organizations, teams, or role-based access control — every authenticated user is an individual owner of their own data. We need sign-in with email+password (and, later, passkeys) without adopting WorkOS or a multi-tenant authorization engine.

Better Auth (`better-auth`) is the chosen integration. It is framework-agnostic with first-class SvelteKit usage (mount the handler in `hooks.server.ts` / a catch-all `+server.ts` and resolve sessions via `auth.api.getSession({ headers })`). Its built-in Prisma adapter targets the legacy generated Prisma Client API. Prisma ORM 8's contract runtime exposes `db.orm` instead, so the built-in adapter is incompatible with this application runtime.

## Decision

Use Better Auth for authentication. Features, in order of adoption:

- **email + password** via the built-in `emailAndPassword` configuration (hashed passwords stored in the application database) — the first and currently-only feature
- **WebAuthn passkeys** via the official `passkey` plugin (`better-auth/plugins/passkey` on the server, `passkeyClient` on the client) — **planned, deferred** (tracked in [`../agent-workflows/deferred-rules.md`](../agent-workflows/deferred-rules.md))

Persist Better Auth models (`user`, `session`, `account`, `verification`) in the same database accessed by Prisma ORM 8. The passkey table is added with the passkey plugin when that feature lands.

Implement a **custom Better Auth adapter** that translates Better Auth's adapter operations into Prisma 8 `db.orm` queries. This preserves one ORM and contract for app data and auth persistence without pretending the legacy Prisma Client adapter is compatible. The adapter conforms to Better Auth's `Adapter` interface (built via its `createAdapter` factory).

Use Better Auth directly in server modules (`src/lib/server/auth/`). Do not introduce a separate `AuthPort` abstraction.

## Hard Principles

- session resolution happens on the server before protected operations (via `auth.api.getSession`)
- every query that reads or writes user-owned data must scope to the authenticated user's id; cross-user data access is a security bug
- the custom adapter is the only supported path from Better Auth to the database
- local/agent dev may use documented session shortcuts, but server enforcement rules stay the same
- auth schema lives in the Prisma 8 contract alongside app data; no parallel migration tool owns auth tables

## Current Defaults

- features: `emailAndPassword` + `emailVerification` (soft gate, ADR 0010) + `changeEmail` + password reset (`sendResetPassword`); `passkey` plugin deferred (order and UX defined per phase)
- sessions are revoked on password change (`revokeOtherSessions`) and on password reset (`revokeSessionsOnPasswordReset`) — a hijacked session must not survive either
- auth flows use SvelteKit **form actions** (submit-and-navigate); remote functions are for submit-and-stay app CRUD
- `BETTER_AUTH_SECRET` required in all profiles; `BETTER_AUTH_URL` set per environment

## Open Change Points

- exact password hashing strategy (Better Auth's default scrypt vs. custom hasher) and password policy
- ~~whether email verification is required at launch~~ — resolved: soft gate (ADR 0010)
- adapter method surface as Better Auth versions evolve; passkey tables when that feature lands

## Related

- ADR 0002 (server-side enforcement)
- ADR 0013 (Prisma ORM 8 contract includes auth tables)
- ADR 0010 (transactional email — verification + change-email transport)
- `docs/agent-rules/auth-security.md`
