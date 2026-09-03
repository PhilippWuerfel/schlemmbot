## Project Configuration

- **Language**: TypeScript
- **Package Manager**: bun
- **Add-ons**: tailwindcss, sveltekit-adapter

---

# AGENTS.md

Operator guide for development agents working in this repository.

## Purpose

Build a web application that translates Planetary Health Diet (PHD) science into simple, practical cooking experiences.

## Do

- Read [`docs/agent-rules/golden-rules.md`](./docs/agent-rules/golden-rules.md) for session absolutes and [`docs/agent-rules/agent-behavior.md`](./docs/agent-rules/agent-behavior.md) for change discipline.
- Keep the app runnable in agent mode without external SaaS dependencies for core development (`@prisma/dev` + Better Auth dev session).
- Enforce authentication and owner checks on the server for every protected read and write.
- Use Better Auth (`better-auth`) in server code; persist users/sessions via the custom Prisma 8 ORM adapter (see ADR 0004).
- Use TypeScript, Svelte 5 runes, shadcn-svelte, and `bun` / `bunx` only. Refactor legacy Svelte when touching a file. See `docs/agent-rules/svelte.md`.
- Update docs and ADRs in the same change when contracts or architectural choices change.
- Keep docs and skills multi-agent compatible (OpenCode, Codex, Pi, Cursor, Claude); run `bun run docs:check` after editing docs, skills, or agent entrypoints. See `docs/agent-rules/multi-agent-compatibility.md`.

## Don't

- Do not use `npm`, `npx`, `pnpm`, or `yarn` in this repository — use `bun`, `bun run`, and `bunx` only (see [`golden-rules.md`](./docs/agent-rules/golden-rules.md)).
- Do not trust client-side session checks for security decisions.
- Do not access protected data directly from the browser.
- Do not query the database from `.svelte` or client-side modules.
- Do not create local-only auth behavior that differs from hosted environments beyond documented dev shortcuts.

## Ask First

Pause and ask before making these changes:

- Authentication provider or session model changes (Better Auth config, passkey policy, adapter contract).
- Runtime profile behavior changes across `production`, `dev`, or `agent`.
- Contract-affecting schema changes that alter documented ownership or data semantics.
- Deleting files, docs, or decisions that impact architecture traceability.

## Commands

Use `bun` for package management and scripts.

- `bun install`
- `bun run dev`
- `bun run check`
- `bun run build`
- `bun run preview`
- `bun run db:docker` — start local Postgres in Docker (`docker compose up -d db`; dev profile)
- `bun run db:agent` — start a per-worktree database through the programmatic `@prisma/dev` API and print `DATABASE_URL`
- `bun run contract:emit` — regenerate the committed contract artifacts
- `bun run db:migrate` — apply the committed Prisma 8 migration graph
- `bun run db:verify` — verify the live schema and contract marker
- `bun run test:db`
- `bun run docs:check` (enforces multi-agent doc/skill compatibility)

## Testing

- Run the smallest relevant test set for each change (`bun test <pattern>`).
- Include unauthenticated or wrong-user scenarios for protected features.
- Verify agent-friendly paths remain first-class.
- Prefer tests that prove server-side session and owner enforcement.
- See `docs/agent-rules/testing.md` for layers and pre-land order.

## Project Structure

- `docs/architecture.md` for system shape and non-negotiable invariants.
- `docs/decisions/` for ADRs and architectural decisions.
- `docs/agent-rules/` for implementation guardrails.
- `docs/product/` for mission, stack, and roadmap.
- `docs/plans/` for adoption and feature planning artifacts.
- `docs/research/` for feasibility and research studies that inform ADRs and plans.

## Common Tasks

- **Add a protected action** → `auth-security.md` + `testing.md` (server enforcement; authenticated + unauthenticated tests)
- **Add schema/entities** → `database.md` + the synced `.agents/skills/prisma-8` skill (per-user ownership; Postgres across profiles; queries in `src/lib/server/models/`)
- **Add sign-in or passkey behavior** → `auth-security.md` + ADR `0004-better-auth-authentication.md`
- **Load/mutate data from the client** → `remote-functions.md` + `sveltekit-boundaries.md` (no direct DB from browser)
- **Add a Svelte page or component** → `frontend-architecture.md` + `svelte.md` + `ui-composition.md` + `shadcn-svelte.md` + `responsive-ui.md` (mobile-first; verify both viewports)
- **Add a localized string** → add the `en` + `de` pair in `src/lib/i18n/messages.ts`, then render with `t('key')` (Svelte, via `useI18n()`) or `translate(locale, 'key')` (server). A forgotten translation fails `bun run check`. See ADR `0007-localization.md`
- **Update the ingredient reference data** → re-run the non-runtime ETL in `tools/ingredients-ingest/` (`uv run ingest.py <BLS xlsx>`), commit the regenerated `out/ingredients.json`, then `bun run db:seed:ingredients` (idempotent upsert + prune; runs in every profile). Global, non-user-owned table + `pg_trgm` search — see ADR `0008-ingredient-reference-data.md`
- **Add a remote function** → `remote-functions.md` (thin handler: validate → session → owner check → domain)
- **Self-verify a UI change in a real browser** → `.agents/skills/playwright-cli/SKILL.md` (start `bun run dev`, log in as the seeded demo user, snapshot-and-assert)
- **Change architecture contracts** → update ADRs and linked docs (`documentation-governance.md`)
- **Work in a git worktree** → `docs/agent-workflows/worktrees.md` + `bun run db:agent`
- **Prepare or apply a migration** → `database.md` + ADR `0013-prisma-orm-8.md`; use `bun run migration:plan`, review generated files, then `bun run db:migrate`
- **Review a diff before merge** → `docs/agent-workflows/review.md`
- **Commit or pre-land** → `git-workflow.md`

## Boundaries

- Browser access to protected data must flow through server-side routes, actions, endpoints, or remote functions.
- The authenticated user owns all recipe data; enforce owner checks on the server before reads and writes.
- Data-access behavior must remain consistent across runtime profiles (same logical model; only `DATABASE_URL` and who manages the server differ).

## Runtime Modes

The repository supports these environment profiles:

- `production`
  - managed Postgres
  - Better Auth with production secrets and passkey RP ID
- `dev`
  - local Postgres in Docker (you start and manage the container separately)
  - Better Auth with dev-friendly settings
- `agent`
  - PGlite-backed Prisma Dev database started through the programmatic `@prisma/dev` API
  - one isolated, uniquely named database per worktree via `bun run db:agent`
  - Better Auth dev session (documented shortcut)

Example agent/worktree settings (after `bun run db:agent`):

```env
APP_ENV=agent
DATABASE_URL=postgresql://...@127.0.0.1:51214/...
BETTER_AUTH_SECRET=dev-only-change-me
BETTER_AUTH_URL=http://localhost:5173
```

Example dev settings (Docker Postgres you manage):

```env
APP_ENV=dev
DATABASE_URL=postgresql://user:pass@localhost:5432/schlemmbot
BETTER_AUTH_SECRET=dev-only-change-me
BETTER_AUTH_URL=http://localhost:5173
```

## Links

- [App setup & shadcn](./docs/app/README.md)
- [Prisma ORM 8 operator guide](./prisma.md)
- [Architecture](./docs/architecture.md)
- [Agent Rules](./docs/agent-rules/) (index: [README](./docs/agent-rules/README.md))
- [Agent Workflows](./docs/agent-workflows/)
- [Decisions (ADRs)](./docs/decisions/)
- [Product context](./docs/product/)
- [Plans](./docs/plans/) (active: [MVP data models + UX foundation](./docs/plans/2026-06-04-mvp-data-models-and-ux-foundation.md); archived adoption plans under [`archive/`](./docs/plans/archive/))
