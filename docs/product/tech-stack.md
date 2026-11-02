# Product Tech Stack

## Language and Tooling

- TypeScript
- Bun only for package management, scripts, and CLI (`bun`, `bun run`, `bunx`) — not npm, npx, pnpm, or yarn

## Target

- **Web only** — responsive single-page web app for mobile-web and desktop-web. No native (iOS/Android) targets; this is the pivot away from Expo.

## Application

- SvelteKit
- Svelte 5 (runes)
- shadcn-svelte
- Prisma ORM 8 contract-first stack: `prisma` 8.0.0-rc.29 CLI and `@prisma/orm-postgres` 8.0.0-rc.22 runtime. These exact RC versions are explicitly approved for this migration and remain exact-pinned.
- Better Auth (`better-auth`) with a custom Prisma 8 ORM adapter; **email + password only** for now (WebAuthn passkeys are *planned, deferred* — see [`../agent-workflows/deferred-rules.md`](../agent-workflows/deferred-rules.md))
- `@prisma/dev` as a dev-only dependency, consumed programmatically by `bun run db:agent`

## Data and Runtime Profiles

| Profile | Database | Notes |
|---------|----------|--------|
| `production` | Managed Postgres | Hosted `DATABASE_URL` |
| `dev` | Postgres in Docker | Container managed separately by developer |
| `agent` | Prisma Dev (PGlite) by default; dedicated per-worktree Docker Postgres (separate from `dev`) when a feature needs a Postgres capability PGlite lacks | One isolated instance per worktree through the programmatic `@prisma/dev` API via `bun run db:agent`; Docker instances are ephemeral (teardown removes container + volume) — see ADR 0001 |

## Authentication

- Better Auth in server code (no `AuthPort` abstraction)
- Active: built-in `emailAndPassword` via form actions
- Deferred: WebAuthn passkeys via the `passkey` plugin (planned, not yet built)
- Session and user persistence via the custom Better Auth adapter over Prisma 8 `db.orm`; Better Auth's built-in adapter expects the legacy Prisma Client API

## Primary Coding Agent

- OpenCode (native `AGENTS.md`, `opencode.json` instructions)
- Portable pointers for Cursor and Claude; Codex reads `AGENTS.md` natively

## Architecture Constraints

- server-side session and owner enforcement
- browser never queries the database directly
- form actions for submit-and-navigate flows (e.g. auth); remote functions for submit-and-stay CRUD (e.g. recipe/inventory edits)
- behavior parity across runtime profiles for data access and owner checks
