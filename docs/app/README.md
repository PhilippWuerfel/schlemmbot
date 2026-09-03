# Application docs

Runtime setup for the SvelteKit app in this repository.

## Stack

- [SvelteKit](https://kit.svelte.dev/) with Svelte 5 runes
- [shadcn-svelte](https://www.shadcn-svelte.com/) (nova style, neutral base) — see [`shadcn-svelte.md`](./shadcn-svelte.md)
- Prisma ORM 8 contract-first runtime — `prisma` 8.0.0-rc.12 and `@prisma/orm-postgres` 8.0.0-rc.8; exact RC use is explicitly approved (ADR 0013)
- Agent skill: [`.agents/skills/shadcn-svelte`](../../.agents/skills/shadcn-svelte/SKILL.md)

## First run (agent mode)

```bash
bun install
bun run db:agent          # copy the printed TCP DATABASE_URL into .env
bun run contract:emit
bun run db:migrate        # replay the committed Prisma 8 baseline on this fresh DB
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
| `bun run contract:emit` | Regenerate committed `contract.json` / `contract.d.ts` through `prisma.config.ts` |
| `bun run db:agent` | Start/reuse a per-worktree database through the programmatic `@prisma/dev` API |
| `bun run migration:plan` | Author a reviewable migration package after a contract change |
| `bun run migration:show` | Show the migration path without applying it |
| `bun run db:migrate` | Apply committed migrations and advance the `db` ref |
| `bun run db:verify` | Verify live schema and marker against the emitted contract |
| `bun run db:seed` | Idempotent demo recipe seed |
| `bun run db:backup:prod` | Back up production and verify the dump with an isolated restore rehearsal |

This first-run sequence is for a fresh database. Before using Prisma 8 migrations against an existing Prisma Next database, follow the [production backup runbook](../operations/production-database-backup.md) and the one-time verify/sign procedure in [`prisma.md`](../../prisma.md). See [`AGENTS.md`](../../AGENTS.md) for full operator guidance.
