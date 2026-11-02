# Git Worktrees And Agent Databases

Follow the location/lifecycle rules in [`git-workflow.md`](../agent-rules/git-workflow.md).

1. Create a task branch/worktree from `main` when concurrent work needs isolation.
2. Run `bun install`, then `bun run db:agent` there.
3. Copy its TCP `DATABASE_URL` to that worktree's `.env`; set `APP_ENV=agent` and the documented Better Auth development settings.
4. For a new empty database, run `bun run db:migrate`, `bun run db:seed:ingredients` and `bun run db:seed`.
5. Run the app and tests only in that worktree.

The helper uses programmatic `@prisma/dev` (PGlite behind the Postgres protocol), not the removed v7 `prisma dev` CLI. It discovers/reuses the named database. Names derive from the branch (or directory fallback); set a unique `PRISMA_DEV_NAME` when needed. Keep that override when stopping it.

Four adjacent ports are reserved from a deterministic worktree-path hash. `PRISMA_DEV_DB_PORT` overrides the database port; control uses port −1, shadow +1, streams +2. Do not reuse another worktree's database or ports.

| Profile | Database |
| --- | --- |
| `dev` | Docker Postgres you manage; fixed `DATABASE_URL` |
| `agent` | Per-worktree programmatic Prisma Dev |

Stop only your helper with `bun run db:agent --stop`. This preserves its data. Remove a finished worktree with `git worktree remove <path>` after preserving the work and obtaining any required cleanup approval. Never reset a shared database to resolve marker problems; see [`prisma.md`](../../prisma.md).

Related: [ADR 0001](../decisions/0001-runtime-profiles.md), [`AGENTS.md`](../../AGENTS.md), `scripts/agent-db.mjs`.
