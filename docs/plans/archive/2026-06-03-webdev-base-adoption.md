# schlemmbot ← phd-webdev-base adoption — progress & next steps

**Status:** ✅ Complete (Phases 0–4) — archived 2026-06-03. Base bootstrapped; PHD
domain feature port is the next session's work (see "Later" below).

**Date:** 2026-06-03

**Context:** schlemmbot is the architectural pivot of the planetary-health-diet (PHD)
app, away from the old Expo + FastAPI stack (`../planetary-health-diet/`) onto the
`phd-webdev-base` stack: **SvelteKit + Svelte 5 runes + Prisma Next + Postgres +
shadcn-svelte**, `bun` toolchain. We are bootstrapping the base now; PHD domain
features get ported later.

**Approach:** incremental, learn-by-doing (the owner is a Python dev new to Svelte).
Add one piece at a time with the "why"; no bulk template copies. Hybrid build:
tooling/config done for them, app/Svelte code written by them with guidance.

## Status by phase

- [x] **Phase 0 — Scaffold.** `sv create` (minimal + TypeScript) → Tailwind v4 add-on → adapter-auto. App boots, typechecks.
- [~] **Phase 1 — Governance.** Paired/incremental, not a bulk dump. Brought: `CLAUDE.md`, `AGENTS.md`, `docs/architecture.md`, `golden-rules.md`, `database.md`, ADRs 0001–0003. Remaining docs/ADRs/skills arrive with the phase they govern.
- [x] **Phase 2 — Data foundation.** Prisma Next contract (`Recipe`), generated types+json, runtime client, server-only boundary, both DB profiles wired, `recipe` table live.
- [x] **Phase 3 — Server model + load (owner writes).** Done: `recipes/types.ts` (DTO), `demo-user.ts`, `models/recipe.ts` (`listRecipesForUser`), `+page.server.ts` load, `scripts/seed-recipes.mjs` (+ `db:seed` script). 5 demo recipes seeded; bare `<li>` list renders end-to-end.
- [x] **Phase 4 — UI / Svelte (owner writes).** shadcn-svelte init (neutral base, nova preset), `card`/`badge`/`button`/`separator` added, token system in `layout.css`, `RecipeCard.svelte` + card-grid `+page.svelte`. Catalog renders; `check` + `build` green. (Homepage to be reworked when PHD features land — parity-as-pixel-match intentionally skipped.)
- [ ] **Phase 5 — DEFERRED.** Better Auth (ADR 0004) + remote functions; not built in the template either.

## What exists now (inventory)

- Toolchain: `package.json` (bun scripts), `svelte.config.js`, `vite.config.ts` (+ tailwind plugin), `tsconfig.json`.
- Styling: Tailwind v4 via `src/routes/layout.css` (`@import 'tailwindcss'`), imported in `+layout.svelte`.
- Data: `src/prisma/contract.prisma` (source of truth) → `contract.json` + `contract.d.ts` (generated), `src/prisma/db.ts` (client), `src/lib/server/db.ts` (server-only re-export), `migrations/`.
- App code: `src/lib/recipes/types.ts`, `src/lib/demo-user.ts`, `src/lib/server/models/recipe.ts`.
- Infra: `docker-compose.yml` (Postgres 17 `db` service), `.envs/.postgres.dev(.example)`.
- Docs: `AGENTS.md`, `CLAUDE.md`, `docs/architecture.md`, `docs/agent-rules/{golden-rules,database}.md`, `docs/decisions/0001–0003`.

## Conventions & decisions

- **bun / bunx only**; **Svelte 5 runes only**; queries live in `models/`, never inline in routes.
- **Server boundary:** browser never touches the DB; import `db` from `$lib/server/db`.
- **DB profiles (ADR 0001):** `dev` = Docker Postgres on `:5432` (the owner's local dev) · `agent` = `prisma dev` (for coding agents/worktrees). `DATABASE_URL` is the only switch.
- **Env split:** app config (`APP_ENV`, `DATABASE_URL`) → root `.env` (framework auto-loads it; gitignored). Container config (`POSTGRES_*`) → `.envs/.postgres.dev` (compose `env_file`; `.envs/*` gitignored except `*.example`).
- **Import extensions:** template convention is `.js` on relative/`$lib` imports (explicit ESM).
- **Deferred (don't build until needed):** `db:agent` helper script (until parallel worktrees are actually used), auth, PHD feature port.

## Next steps (ordered)

1. **Phase 3 File 4:** write `src/routes/+page.server.ts` — a `load` calling `listRecipesForUser(DEMO_USER_ID)`, returning `{ recipes }`.
2. **Seed:** insert a few `Recipe` rows with `userId = 'demo-user'` so the catalog isn't empty (quick `psql` insert, or a small seed script).
3. **Phase 4 UI:** `bunx shadcn-svelte init`; add `card`, `badge`, `button`, `separator`; owner writes `RecipeCard.svelte` + real `+page.svelte` (+ layout). Verify `bun run dev` shows the catalog and `bun run build` passes → **parity**.
4. **Commit each step.**
5. **Later:** Better Auth + owner checks (ADR 0004), remote functions (`src/lib/remote-functions/`), the `db:agent` helper, then port PHD domain features (old `docs/SPEC.md`, localization, region/seasonal).

## Pointers

`AGENTS.md` (operator hub) · `docs/architecture.md` (system map) · `docs/agent-rules/golden-rules.md` · ADRs `docs/decisions/0001–0003` · template source: `../phd-webdev-base/`.
