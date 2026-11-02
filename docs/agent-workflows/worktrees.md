# Git Worktrees And Agent Databases

Project-specific database setup for worktrees. Follow the general location and lifecycle rules in [`git-workflow.md`](../agent-rules/git-workflow.md).

## Convention

1. Create a worktree from `main` (or your base branch) for the task.
2. In that worktree directory, run `bun run db:agent` in its own terminal (or as a background process). It starts a dedicated, persistent Prisma Dev (PGlite) database and keeps running until Ctrl+C.
3. Copy the printed `DATABASE_URL` into that worktree's `.env` (or export it in the shell), then run `bun run db:migrate` and the seeds (`bun run db:seed:ingredients`, `bun run db:seed`).
4. Run `bun run dev` and tests only inside that worktree.

Each worktree must use a **unique** server name and port block so instances do not clash.

## Naming

The helper script derives a stable name from:

- current branch name, or
- directory basename plus a path hash

Override with `PRISMA_DEV_NAME=my-task` when needed.

## Ports

Prisma Dev needs four ports (HTTP, database, shadow database, streams). `scripts/agent-db.ts` derives a block of four in `52000–52799` from the worktree path, away from Prisma Dev's defaults (`51213–51216`). Override the database port with `PRISMA_DEV_DB_PORT=<port>` (the other three follow it).

The Prisma 8 CLI's `prisma dev` command now runs Prisma Composer apps and no longer starts a standalone database, so the helper uses `@prisma/dev`'s programmatic API. Prefer `bun run db:agent` so naming stays consistent.

## Dev profile (Docker Postgres) vs agent profile

| Profile | When | Database |
|---------|------|----------|
| `dev` | everyday local coding on main checkout | Postgres in Docker you manage; fixed `DATABASE_URL` |
| `agent` | coding agents, parallel worktrees | Prisma Dev per worktree via `bun run db:agent` |

Do not point multiple worktrees at the same Docker database unless you intentionally share state.

## Cleanup

- Stop a server with Ctrl+C (or by ending the `bun run db:agent` process). Data persists for the next start under the same name.
- Remove worktree: `git worktree remove <path>` after merging or abandoning the branch.

## Related

- ADR [`0001-runtime-profiles.md`](../decisions/0001-runtime-profiles.md)
- [`AGENTS.md`](../../AGENTS.md) Runtime Modes
- `scripts/agent-db.ts`
