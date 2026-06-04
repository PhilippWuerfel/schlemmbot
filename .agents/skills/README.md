# Agent skills (vendor-neutral)

Prisma Next skills are copied from upstream templates. They sometimes show `pnpm`, `npm`, or `npx` in examples.

**In this repository, always use Bun:**

- `bun install` instead of `npm install` / `pnpm install` / `yarn`
- `bunx` instead of `npx` / `pnpm dlx`
- `bun prisma-next …` instead of `pnpm prisma-next …` or `npx prisma-next …`
- `bun run <script>` for `package.json` scripts

See [`docs/agent-rules/golden-rules.md`](../../docs/agent-rules/golden-rules.md) and [`prisma-next.md`](../../prisma-next.md).

## App skills

- [`shadcn-svelte`](./shadcn-svelte/SKILL.md) — add and compose shadcn-svelte primitives (`bunx shadcn-svelte add`)
- [`playwright-cli`](./playwright-cli/SKILL.md) — drive a live browser to self-verify UI work (login, navigate, snapshot, assert)
