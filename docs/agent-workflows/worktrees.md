# Git Worktrees And Agent Databases

Use one git worktree per task when parallel agent or human work would otherwise collide on branches or databases.

## Convention

1. Create a worktree from `main` (or your base branch) for the task.
2. In that worktree directory, run `bun run db:agent` to start a dedicated Prisma Dev instance through `@prisma/dev`.
3. Copy the printed `DATABASE_URL` into that worktree's `.env` (or export it in the shell).
4. Run `bun run dev` and tests only inside that worktree.

Each worktree must use a **unique** Prisma Dev server name and port range so instances do not clash.

## Naming

The helper script derives a stable name from:

- git worktree path, or
- current branch name, or
- directory basename

Override with `PRISMA_DEV_NAME=my-task` when needed.

## Programmatic lifecycle

`scripts/agent-db.mjs` is the canonical entrypoint. It calls `getPrismaDevServerConnection()` and `startPrismaDevServer()` from `@prisma/dev`; do not substitute an assumed `prisma dev` CLI command. The helper reuses an existing named instance or starts a stateful detached process, records its PID in the operating-system temporary directory, and prints its TCP `DATABASE_URL`.

## Ports

The helper derives a stable block of four adjacent ports from the worktree path (control, database, shadow, streams). Override the database port only when necessary:

```bash
PRISMA_DEV_DB_PORT=51220 bun run db:agent
```

Do not share a port block between worktrees.

## Dev profile (Docker Postgres) vs agent profile

| Profile | When | Database |
|---------|------|----------|
| `dev` | everyday local coding on main checkout | Postgres in Docker you manage; fixed `DATABASE_URL` |
| `agent` | coding agents, parallel worktrees | Prisma Dev per worktree via programmatic `@prisma/dev` in `bun run db:agent` |

Do not point multiple worktrees at the same Docker database unless you intentionally share state.

## Initialize and cleanup

- Initialize a fresh worktree database with `bun run db:migrate`, then seed as needed. The committed Prisma 8 baseline is the source of truth.
- Stop the detached helper-owned Prisma Dev process with `bun run db:agent --stop` before abandoning a worktree. Use the same `PRISMA_DEV_NAME` override used to start it, if any.
- Remove worktree: `git worktree remove <path>` after merging or abandoning the branch.

## Related

- ADR [`0001-runtime-profiles.md`](../decisions/0001-runtime-profiles.md)
- [`AGENTS.md`](../../AGENTS.md) Runtime Modes
- `scripts/agent-db.mjs`
