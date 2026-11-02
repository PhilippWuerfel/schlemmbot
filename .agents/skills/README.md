# Shared agent skills

Skills live here for OpenCode, Codex, Pi, Cursor and Claude.

## Prisma ORM 8

Load [`prisma-8/SKILL.md`](prisma-8/SKILL.md) and the matching reference before changing the data layer. It is synced from the exact installed `@prisma/orm-postgres` version by `bunx prisma skills sync` (also run on install). Do not use or restore the retired `prisma-next-*` skills. The old migration graph is archived for traceability, not execution.

Upstream examples sometimes use other package managers: translate any npm/pnpm/yarn command to `bun`, `bun run`, or `bunx`. Project rules override upstream suggestions to commit automatically, reset databases, or modify unrelated platform configuration. Only commit with explicit approval.

The separately synced Composer/platform skills are relevant only if explicitly working on those products; this app uses ordinary PostgreSQL, not Prisma Compute or Composer.

See [`prisma.md`](../../prisma.md), [`AGENTS.md`](../../AGENTS.md), and the [clean-start record](../../docs/plans/2026-11-02-prisma-8-clean-start.md).
