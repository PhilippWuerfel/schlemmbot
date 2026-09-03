# Golden Rules

Short list of absolutes. Full topic index: [`README.md`](./README.md). Entry guide: [`AGENTS.md`](../../AGENTS.md).

## Language and tooling

- **TypeScript over JavaScript.** When you touch a `.js` file that has no reason to stay JS, convert it to `.ts`.
- **Svelte 5 runes only.** `$props`, `$state`, `$derived`, `$bindable`. When you touch a file using `export let`, `$:`, `<slot />`, `on:click`, or `createEventDispatcher`, refactor it. See [`svelte.md`](./svelte.md).
- **Use `bun` / `bunx` only — never `npm`, `npx`, `pnpm`, or `yarn`.** All `package.json` scripts run via `bun`; use `bunx` for one-off CLIs (e.g. shadcn-svelte).
- **No `as unknown as X` double casts** — fix the underlying type. See [`typescript-safety.md`](./typescript-safety.md).
- **Never bypass pre-commit / CI** by adding `--no-verify` or skipping hooks.

## Auth and data

- **Server-side enforcement only.** Do not trust client-side session checks for security decisions.
- **Resolve sessions via Better Auth on the server** (`auth.api.getSession({ headers })`) before protected reads or writes.
- **Per-user ownership.** The authenticated user owns their recipe data; verify on the server.

## Protected data flow

- **Browser code never reaches the database directly.** Protected reads and writes cross a server boundary (loaders, actions, `+server.ts`, remote functions). See [`sveltekit-boundaries.md`](./sveltekit-boundaries.md) and [`remote-functions.md`](./remote-functions.md).
- **Client CRUD goes through remote functions** in `src/lib/remote-functions/`. Use `+server.ts` for webhooks, the Better Auth handler mount, and binary/download responses only.

## Docs and contracts

- **Update ADRs and linked docs** when architecture contracts change. See [`documentation-governance.md`](./documentation-governance.md).
- **Run `bun run docs:check`** after editing docs, skills, or agent entrypoints. See [`multi-agent-compatibility.md`](./multi-agent-compatibility.md).

## Runtime parity

- **Data-access and owner-check behavior must be identical** across `production`, `dev`, and `agent` profiles.
- **Keep agent mode first-class:** core development runs per worktree on a zero-setup Prisma Dev database started through `@prisma/dev`; a feature needing a Postgres capability PGlite lacks uses a dedicated per-worktree Docker Postgres instead of a workaround (ADR 0001).

## Tests

- Only run tests relevant to your change (`bun test <pattern>`), not the full suite unless asked.
- Include at least one unauthenticated or wrong-session scenario for protected features. See [`testing.md`](./testing.md).

## When in doubt

- Read [`AGENTS.md`](../../AGENTS.md) for the Common Tasks map.
- Read [`docs/architecture.md`](../architecture.md) for the system map.
- Check [`README.md`](./README.md) for the topic rule.
