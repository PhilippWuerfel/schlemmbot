# Agent skills (vendor-neutral)

Prisma Next skills are copied from upstream templates. They sometimes show `pnpm`, `npm`, or `npx` in examples.

**In this repository, always use Bun:**

- `bun install` instead of `npm install` / `pnpm install` / `yarn`
- `bunx` instead of `npx` / `pnpm dlx`
- `bun prisma-next …` instead of `pnpm prisma-next …` or `npx prisma-next …`
- `bun run <script>` for `package.json` scripts

See [`docs/agent-rules/golden-rules.md`](../../docs/agent-rules/golden-rules.md) and [`prisma-next.md`](../../prisma-next.md).

## Transition to Prisma 8

The application on `main` still uses Prisma Next 0.14. Keep its runtime-matching skills until [PR 31](https://github.com/PhilippWuerfel/schlemmbot/pull/31) lands; Prisma 8 is the agreed target, not a new series of Prisma Next minor upgrades.

The refreshed `prisma-next-upgrade` material and `skills-lock.json` preserve the pending upstream update for transition reference. They do not authorize package upgrades, codemods, signing or commits. In particular, do not run a recursive legacy migration codemod against the primary checkout or archived migration history just because this skill is present.

The Prisma 8 candidate already uses the package-synced `prisma-8` skill, with cumulative transition references, and replaces the legacy upgrade skill/lockfile. When integrating this documentation branch into that candidate, retain the Prisma 8 replacement rather than restoring old skill files or `skills-lock.json`. Reconcile relevant transition information with the current synced references instead of copying obsolete instructions over them.

See the [dependency refresh and cutover plan](../../docs/plans/2026-09-08-prisma-8-production-cutover.md) for status and approval gates. Repository Bun, simplicity, ownership and commit rules override upstream examples.

## Prisma Next 0.14 compatibility

The upstream `v0.14.0` skills still contain some pre-0.14 query examples. In this repository:

- Postgres ORM and SQL access is always namespace-qualified: use `db.orm.public.User` and `db.sql.public.user`, including on transaction clients.
- The emitted 0.14 ORM surface does not expose relation `.include(...)`; query related models explicitly and use a transaction when the reads must be atomic.

## App skills

- [`shadcn-svelte`](./shadcn-svelte/SKILL.md) — add and compose shadcn-svelte primitives (`bunx shadcn-svelte add`)
- [`playwright-cli`](./playwright-cli/SKILL.md) — drive a live browser to self-verify UI work (login, navigate, snapshot, assert)
