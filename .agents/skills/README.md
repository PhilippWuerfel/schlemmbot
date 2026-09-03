# Agent skills (vendor-neutral)

The official Prisma skills synced for the installed toolchain are:

- [`prisma-8`](./prisma-8/SKILL.md) — Prisma ORM 8 contracts, runtime, queries, and migrations
- [`prisma-composer`](./prisma-composer/SKILL.md) — Prisma Composer; load only for Composer-specific work

They may show other package managers in upstream examples.

**In this repository, always use Bun:**

- `bun install` instead of `npm install` / `pnpm install` / `yarn`
- `bunx` instead of `npx` / `pnpm dlx`
- `bunx prisma …` for direct Prisma CLI calls; prefer repository scripts such as `bun run contract:emit` and `bun run db:migrate`
- `bun run <script>` for `package.json` scripts

See [`docs/agent-rules/golden-rules.md`](../../docs/agent-rules/golden-rules.md) and [`prisma.md`](../../prisma.md).

## Installed Prisma 8 RC

This repository explicitly approves and exact-pins `prisma` 8.0.0-rc.12 and `@prisma/orm-postgres` 8.0.0-rc.8 during the migration. Treat the synced skill and its references as version-specific guidance, subject to these local rules:

- Use Bun only, regardless of package-manager commands shown upstream.
- Postgres ORM and SQL access is namespace-qualified: use `db.orm.public.User` and `db.sql.public.user`, including on transaction clients.
- `prisma.config.ts` is the CLI configuration, and `bun run contract:emit` regenerates committed `contract.json` and `contract.d.ts` artifacts.
- `bun run db:agent` uses the programmatic `@prisma/dev` API; do not replace it with a CLI lifecycle command.

## App skills

- [`shadcn-svelte`](./shadcn-svelte/SKILL.md) — add and compose shadcn-svelte primitives (`bunx shadcn-svelte add`)
- [`playwright-cli`](./playwright-cli/SKILL.md) — drive a live browser to self-verify UI work (login, navigate, snapshot, assert)
