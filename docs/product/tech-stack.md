# Product Tech Stack

## Language and Tooling

- TypeScript
- Bun only for package management, scripts, and CLI (`bun`, `bun run`, `bunx`) — not npm, npx, pnpm, or yarn

## Application

- SvelteKit
- Svelte 5 (runes)
- shadcn-svelte
- Prisma Next (ORM and data-contract layer)
- Better Auth (`better-auth`) with custom Prisma Next adapter; passkeys via the `passkey` plugin
- classic Prisma CLI / `@prisma/dev` as dev-only dependency (`prisma dev` for agent mode)

## Data and Runtime Profiles

| Profile | Database | Notes |
|---------|----------|--------|
| `production` | Managed Postgres | Hosted `DATABASE_URL` |
| `dev` | Postgres in Docker | Container managed separately by developer |
| `agent` | `prisma dev` | PGlite-backed; one instance per worktree via `bun run db:agent` |

## Authentication

- Better Auth in server code (no `AuthPort` abstraction)
- Features: built-in `emailAndPassword`, WebAuthn passkeys via the `passkey` plugin
- Session and user persistence via custom Better Auth adapter on Prisma Next

## Primary Coding Agent

- OpenCode (native `AGENTS.md`, `opencode.json` instructions)
- Portable pointers for Cursor and Claude; Codex reads `AGENTS.md` natively

## Architecture Constraints

- server-side session and owner enforcement
- browser never queries the database directly
- remote functions as default client-to-server CRUD path
- behavior parity across runtime profiles for data access and owner checks
