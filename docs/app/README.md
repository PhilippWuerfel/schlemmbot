# Application docs

Runtime setup for the SvelteKit app in this repository.

## Stack

- [SvelteKit](https://kit.svelte.dev/) with Svelte 5 runes
- [shadcn-svelte](https://www.shadcn-svelte.com/) (nova style, neutral base) — see [`shadcn-svelte.md`](./shadcn-svelte.md)
- [Prisma Next](https://www.prisma.io/docs/orm/prisma-next) — contract in `src/prisma/`
- Agent skill: [`.agents/skills/shadcn-svelte`](../../.agents/skills/shadcn-svelte/SKILL.md)

## First run (agent mode)

```bash
bun install
bun run db:agent          # copy TCP DATABASE_URL from output or `bunx prisma dev ls` into .env
bun run contract:emit
bun run db:init           # after contract changes
bun run db:seed
bun run dev
```

Open `/` for the recipe catalog demo (seeded planetary-health examples).

## Scripts

| Script | Purpose |
|--------|---------|
| `bun run dev` | Vite dev server |
| `bun run check` | `svelte-check` |
| `bun run build` | Production build |
| `bun run contract:emit` | Regenerate `contract.json` / `contract.d.ts` |
| `bun run db:agent` | Start per-worktree `prisma dev` |
| `bun run db:init` | Apply contract to empty DB + sign marker |
| `bun run db:seed` | Idempotent demo recipe seed |
| `bun run db:backup:prod` | Create a private production gzip backup; restore testing is a separate operator step |

See the [production database backup runbook](../operations/production-database-backup.md) before a
high-risk database change. See [`AGENTS.md`](../../AGENTS.md) for full operator guidance.
