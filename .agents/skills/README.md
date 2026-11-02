# Agent skills (vendor-neutral)

Skills live in this shared directory so every supported agent can load them (see [`docs/agent-rules/multi-agent-compatibility.md`](../../docs/agent-rules/multi-agent-compatibility.md)).

## Prisma ORM 8 skills (package-synced — do not edit)

`prisma-8`, `prisma-composer-core-concepts` and `prisma-platform-core-concepts` ship inside the installed Prisma packages. `prisma skills sync` (run by `postinstall`, i.e. every `bun install`) copies them here, matched to the installed version. They are gitignored, not committed: run `bun install` in a fresh worktree before reading them.

- [`prisma-8`](./prisma-8/SKILL.md) — contract, migrations, queries, runtime, debugging. Read it before any data-layer change; it is the source of truth over upstream web docs and memory.
- The Composer/Platform skills come with the `prisma` CLI. This project deploys to its own VPS (ADR 0009), not Prisma Compute; ignore them unless that changes.

Upstream examples use `pnpm`/`npm`/`npx`. **In this repository, always use Bun:** `bun install`, `bunx`, `bun run <script>`. Repository rules (Bun, simplicity, ownership, commit rules) override upstream examples. See [`prisma.md`](../../prisma.md) for this project's Prisma workflow and its deviations (no `db update`, fresh baseline).

## App skills

- [`shadcn-svelte`](./shadcn-svelte/SKILL.md) — add and compose shadcn-svelte primitives (`bunx shadcn-svelte add`)
- [`playwright-cli`](./playwright-cli/SKILL.md) — drive a live browser to self-verify UI work (login, navigate, snapshot, assert)
