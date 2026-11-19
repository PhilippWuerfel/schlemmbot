# Application docs

Runtime setup for the SvelteKit app in this repository.

## Stack

- [SvelteKit](https://kit.svelte.dev/) with Svelte 5 runes
- [shadcn-svelte](https://www.shadcn-svelte.com/) (nova style, neutral base) — see [`shadcn-svelte.md`](./shadcn-svelte.md)
- [Prisma ORM 8](https://www.prisma.io/docs/prisma-orm/add-to-existing-project/postgresql) — contract in `src/prisma/`; project workflow in [`prisma.md`](../../prisma.md)
- Agent skill: [`.agents/skills/shadcn-svelte`](../../.agents/skills/shadcn-svelte/SKILL.md)

## First run (agent mode)

```bash
bun install
bun run db:agent          # separate terminal; keeps running — copy the printed DATABASE_URL into .env
bun run db:migrate        # apply the committed migrations
bun run db:seed:ingredients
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
| `bun run db:agent` | Start the per-worktree Prisma Dev database (foreground) |
| `bun run migration:plan --name <slug>` | Plan a migration from the contract change |
| `bun run db:migrate` | Apply pending migrations and advance the `db` ref |
| `bun run db:verify` | Check marker + schema against the contract |
| `bun run db:seed` | Idempotent demo recipe seed |

See [`AGENTS.md`](../../AGENTS.md) for full operator guidance.
