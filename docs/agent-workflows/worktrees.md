# Git Worktrees And Agent Databases

Project-specific database setup for worktrees. Follow the general location and lifecycle rules in [`git-workflow.md`](../agent-rules/git-workflow.md).

## Convention

1. Create a worktree from `main` (or your base branch) for the task.
2. In that worktree directory, run `bun run db:agent` to start a dedicated `prisma dev` instance.
3. Copy the printed `DATABASE_URL` into that worktree's `.env` (or export it in the shell).
4. Run `bun run dev` and tests only inside that worktree.

Each worktree must use a **unique** `prisma dev` server name so instances do not clash.

## Naming

The helper script derives a stable name from:

- git worktree path, or
- current branch name, or
- directory basename

Override with `PRISMA_DEV_NAME=my-task` when needed.

## Ports

`prisma dev` assigns ports (defaults documented in Prisma docs). If you run multiple servers, pass explicit ports when starting manually:

```bash
bunx prisma dev --name phd-feature-x --db-port 51220 --detach
```

Prefer `bun run db:agent` so naming stays consistent.

## Dev profile (Docker Postgres) vs agent profile

| Profile | When | Database |
|---------|------|----------|
| `dev` | everyday local coding on main checkout | Postgres in Docker you manage; fixed `DATABASE_URL` |
| `agent` | coding agents, parallel worktrees | `prisma dev` per worktree via `bun run db:agent` |

Do not point multiple worktrees at the same Docker database unless you intentionally share state.

## Cleanup

- Stop unused servers: `bunx prisma dev stop` or `prisma dev rm` (see Prisma dev CLI docs).
- Remove worktree: `git worktree remove <path>` after merging or abandoning the branch.

## Related

- ADR [`0001-runtime-profiles.md`](../decisions/0001-runtime-profiles.md)
- [`AGENTS.md`](../../AGENTS.md) Runtime Modes
- `scripts/agent-db.mjs`
