# Prisma Next migration hardening + VPS deploy — execution plan

**Status:** ✅ Plan — ready to execute. Supersedes the problem brief
[`2026-06-10-prisma-next-migration-hardening.md`](./2026-06-10-prisma-next-migration-hardening.md)
(kept for traceability). **Date:** 2026-06-10. **Branch:** `prisma-next-migration-hardening`.

**Goal (owner's words):** *"Be sure I can deploy the application simple and stable."* Establish the
formal Prisma Next migration path **and** a concrete VPS deploy that leverages the existing
`vps-infra` (shared Traefik) pattern — in the fewest moving parts that are still production-stable.

---

## Decisions locked (from the 2026-06-10 planning Q&A)

1. **Deploy target is the VPS**, using the `vps-infra` pattern: shared Traefik on an external `proxy`
   Docker network, per-project `docker-compose.prod.yml`, tag-triggered GitHub Actions running three
   VPS-side scripts (`pre-deploy` → `deploy` → `post-deploy`). Mirrors
   `~/dev/github/planetary-health-diet`. **`post-deploy` runs `prisma-next migrate` then the
   ingredient seed** — the exact slot where PHD runs `alembic upgrade head`.
2. **pg_trgm: simplest stable path — folded into the baseline edge.** The extension + GIN trigram
   indexes live as `createExtension`/`rawSql` ops **appended to the auto-emitted baseline
   `migration.ts`** (then self-emitted), not as a standalone migration. **Why not standalone:** a
   pg_trgm-only migration is a `from == to` self-edge (pg_trgm is raw SQL the PSL contract can't model,
   so it doesn't move the contract hash). Prisma Next 0.13 **rejects** that with `PN-MIG-5002`
   ("true no-op self-edge"); `labels`/`invariants`/`rawSql` in `describe()` do **not** satisfy it —
   only a `dataTransform` does, and abusing a data-backfill hook to carry DDL was rejected as a
   semantic lie. Riding the `null → contract` baseline edge is a valid non-noop edge, so the raw ops
   apply cleanly there, and the index logically belongs with the `ingredient` table it indexes.
   **Caveat (verified):** `db init` stamps a DB straight to the contract hash and **bypasses the
   baseline's raw ops** — so a `db init`'d DB has tables but no pg_trgm. The deploy/dev path therefore
   runs `migrate` against an **empty** DB (walks `null → hash`, executing the raw ops); never `db init`
   before `migrate` in deploy. **Keep `ensureTrigramSearch()`** in `models/ingredient.ts` — the test
   suite calls it directly in `beforeAll`, it stays an idempotent belt-and-suspenders call in the seed,
   **and it is the safety net that re-applies pg_trgm if the baseline is ever regenerated** (re-emitting
   the baseline drops the hand-added block). No reverse-engineering of granular history: let
   `migration plan` auto-emit the baseline; we only append the raw pg_trgm ops to it.
3. **Live dev DB: reset from scratch is fine.** Adopt a `migrate`-first flow everywhere (dev, agent,
   prod). Add a `db:reset` convenience. `db update` is retained only for throwaway ad-hoc local
   experiments, never the documented path and never against shared/prod.
4. **Raw-SQL escape hatch stays minimal** — `raw-db.ts` remains the single contained exception; no
   typed wrapper added.

## Assumptions to confirm at execution (not blockers — sensible defaults chosen)

- **SvelteKit adapter → `@sveltejs/adapter-node`.** `adapter-auto` can't target a self-hosted
  container. `adapter-node` emits a Node server (`build/index.js`) we run **with `bun`** in the
  container (honours the bun-only rule for scripts/tooling; the server runtime is bun executing the
  built output). If the experimental `remoteFunctions` + async runtime misbehave under adapter-node
  at build, fall back to `svelte-adapter-bun`; verify in Phase 3 before wiring deploy.
- **Production domain** is templated as `${APP_DOMAIN}` (e.g. `schlemmbot.<your-domain>`). Real value
  ships in the gitignored `.envs/.compose.prod` and a DNS A record — decided at VPS-onboarding time
  (Phase 7), not baked into git.
- **`prisma-next` CLI is available inside the prod image** so `migrate` runs at deploy. The image
  installs all deps (incl. the `prisma-next` dev dependency). This does **not** violate ADR 0003 —
  that rule forbids *classic* `prisma`/`@prisma/dev` in prod; `prisma-next` is the contract tooling.
- **`postgres:17-alpine` ships `pg_trgm`** (contrib is included in the official image). Verified path,
  but re-confirm in Phase 1 on the scratch DB.

---

## Target deploy topology (text)

```
                 Internet :443
                     │
        ┌────────────▼─────────────┐   external docker network: proxy
        │  vps-infra: Traefik v3   │◄──────────────┐
        │  (Let's Encrypt, HTTP→S) │               │
        └────────────┬─────────────┘               │
   Host(`${APP_DOMAIN}`) → router schlemmbot-secure │
                     │                              │
   /opt/apps/schlemmbot  (docker-compose.prod.yml, name: schlemmbot)
        ┌────────────▼─────────────┐     ┌──────────────────────────┐
        │ app (SvelteKit/adapter-  │     │ db (postgres:17-alpine)   │
        │ node, run via bun)       │────▶│ volume pgdata, default    │
        │ networks: proxy, default │     │ network only (no Traefik) │
        └──────────────────────────┘     └──────────────────────────┘
   deploy: post-deploy runs  `bunx prisma-next migrate` then `db:seed:ingredients`
```

`DATABASE_URL` inside prod points at `db:5432` (compose service DNS). Single app domain (no separate
API/web split — schlemmbot is one SvelteKit app, unlike PHD's api+web).

---

## Phases

> Process guardrails (carry through every phase): **plan-first, no surprise edits**; **one commit per
> phase**; **pause for the owner to preview the diff in VS Code Source Control before each commit**
> (do not auto-commit); each phase ends with **explicit manual test steps**; verify DB/runtime
> plumbing in the **real `bun run dev` node server**, not just `bun test` (the error-#1 lesson). Park
> teaching/explanations in the learning doc, not inline comments.

### Phase 0 — Scratch DB + branch sanity (no commit)

**Goal:** a throwaway DB to walk the baseline on, so we never mutate the live dev DB mid-walk.

Steps:
1. Confirm on branch `prisma-next-migration-hardening`; `git status` clean.
2. Ensure local Postgres is up: `bun run db:docker`.
3. Create a scratch database on the same instance:
   ```bash
   docker compose exec -T db psql -U schlemmbot -d schlemmbot -c 'CREATE DATABASE schlemmbot_scratch;'
   ```
4. Export a scratch URL for the walk (this shell only — do **not** touch `.env`):
   ```bash
   export SCRATCH_URL='postgresql://schlemmbot:schlemmbot_local@localhost:5432/schlemmbot_scratch'
   ```

**Manual test:** `psql "$SCRATCH_URL" -c '\dt'` returns an empty table list (fresh DB).

---

### Phase 1 — Establish the migration baseline + pg_trgm migration

**Goal:** committed, replayable migration packages that (a) capture the current full schema and
(b) provision pg_trgm. Walked on the scratch DB.

Steps:
1. Add migration/verify scripts to `package.json`:
   ```jsonc
   "db:migrate":     "prisma-next migrate",
   "db:verify":      "prisma-next db verify",
   "migration:plan": "prisma-next migration plan",
   "migration:new":  "prisma-next migration new",
   "migration:show": "prisma-next migration show",
   "db:reset":       "bun scripts/db-reset.mjs"   // built in Phase 2
   ```
2. Emit the contract and baseline against the **empty migration graph**:
   ```bash
   bun run contract:emit
   bunx prisma-next db init --db "$SCRATCH_URL"
   bunx prisma-next migration plan --name baseline
   ```
   - **Observed (2026-06-10):** a **single** `null → hash` baseline dir was emitted (not the
     two-bundle the original draft anticipated). That is the cleaner outcome and is fine. If a stale
     partial baseline dir is left behind from an earlier attempt (e.g. one holding only
     `migration.json` after files were deleted), **remove it** — a baseline node with no `ops.json`
     is corrupt and duplicates the `null →` root. If you instead hit `MIGRATION.HASH_NOT_IN_GRAPH` /
     `SNAPSHOT_MISSING`, follow the skill's recovery (realign `db` ref to a graph node, or
     `db update --advance-ref db`) — do **not** improvise.
3. Fold the pg_trgm ops into the **baseline** `migration.ts` `operations` getter (do **not** create a
   standalone migration — that is a `PN-MIG-5002` self-edge; see decision #2). Append after the last
   table/FK op, mirroring `ensureTrigramSearch()` exactly so DBs that already ran the seed see no diff,
   and add a `HAND-ADDED pg_trgm` comment block flagging that it is non-contract and must be re-added
   if the baseline is regenerated:
   - `createExtension('pg_trgm')` (factory confirmed present in 0.13 `@prisma-next/postgres/migration`).
   - two `rawSql({ id, label, operationClass: 'additive', target, execute, precheck, postcheck })`
     ops issuing the **idempotent** DDL:
     `CREATE INDEX IF NOT EXISTS "ingredient_nameDe_trgm_idx" ON ingredient USING gin ("nameDe" gin_trgm_ops)`
     and the `nameEn` twin. (PSL / `createIndex` can't express the `gin_trgm_ops` operator class —
     that's why these are raw.)
   Then **self-emit** to regenerate `ops.json`/`migration.json` in sync:
   `node migrations/app/<baseline-dir>/migration.ts`.
4. Apply + verify on a **fresh empty** scratch (drop/recreate first — the `db init` in step 2 already
   stamped the previous scratch at the hash, which would make `migrate` a no-op and **skip the raw
   pg_trgm ops**; the deploy path is `migrate`-from-empty, so test that, not `db init`):
   ```bash
   docker compose exec -T db psql -U schlemmbot -d schlemmbot -c 'DROP DATABASE schlemmbot_scratch;'
   docker compose exec -T db psql -U schlemmbot -d schlemmbot -c 'CREATE DATABASE schlemmbot_scratch;'
   bunx prisma-next migrate --db "$SCRATCH_URL"          # walks null -> hash, runs the baseline ops
   bunx prisma-next db verify --db "$SCRATCH_URL"
   bunx prisma-next migrate --db "$SCRATCH_URL"          # re-run: expect "Already up to date"
   docker compose exec -T db psql -U schlemmbot -d schlemmbot_scratch -c "SELECT extname FROM pg_extension WHERE extname='pg_trgm';"
   docker compose exec -T db psql -U schlemmbot -d schlemmbot_scratch -c "\di ingredient_name*_trgm_idx"
   ```

**Manual test:** `migrate` from empty completes; `db verify` returns `ok: true`; re-running `migrate`
reports "Already up to date"; pg_trgm extension + both GIN indexes exist on scratch. (Single baseline
dir under `migrations/app/`; no separate `add_pg_trgm_search` — see decision #2.)

**Commit (after preview):** `Feature(db): baseline migration with pg_trgm; migrate/verify scripts`
Files: `migrations/app/**`, `package.json`. (Migration packages — `migration.json`, `ops.json`,
`end-contract.*`, `migration.ts` — are committed verbatim; do not edit `ops.json` by hand.)

---

### Phase 2 — Adopt migrate-first locally; reset dev DB; keep the seed honest

**Goal:** the live dev DB runs on the new migration path; search still works; tests green.

Steps:
1. Add `scripts/db-reset.mjs` (bun): drop + recreate the `schlemmbot` database, then
   `prisma-next migrate` → `db:seed:ingredients` → optional `db:seed` (recipes, dev only). It should
   read `DATABASE_URL` and refuse to run unless `APP_ENV` is `dev` or `agent` (never prod). Keep it
   small and idempotent.
2. Leave `ensureTrigramSearch()` in `models/ingredient.ts` **as-is** (tests depend on it; idempotent).
   In `scripts/seed-ingredients.mjs`, keep the `ensureTrigramSearch()` call (harmless after migrate;
   it's the safety net for any DB that reached tables via a non-migrate path). Add a one-line comment
   noting the migration is now the source of truth and this call is the idempotent fallback.
3. Reset and rehydrate the real dev DB:
   ```bash
   bun run db:reset           # drop+recreate schlemmbot, migrate, seed ingredients (+recipes)
   bun run db:verify          # expect ok
   ```
4. Drop the scratch DB: `docker compose exec -T db psql -U schlemmbot -d schlemmbot -c 'DROP DATABASE schlemmbot_scratch;'`

**Manual test (real runtime, not just bun test):**
- `bun run dev`, log in, open inventory, type `tomate` / `2 EL Olivenöl` → autocomplete + parse work
  (proves pg_trgm provisioned via migrate, and the pool/marker path still healthy — error-#1 lesson).
- `bun run test:db` → all DB integration tests pass (ingredient test's `ensureTrigramSearch()` still
  resolves).
- `bun run check` clean.

**Commit (after preview):** `Feature(db): migrate-first dev flow (db:reset); seed keeps idempotent pg_trgm fallback`
Files: `scripts/db-reset.mjs`, `scripts/seed-ingredients.mjs`, `package.json`.

---

### Phase 3 — Production container (adapter-node + Dockerfile + healthcheck)

**Goal:** a buildable, runnable prod image; proven locally before any deploy wiring.

Steps:
1. `bun add -d @sveltejs/adapter-node`; switch `svelte.config.js` to `adapter-node`. Keep the
   experimental `remoteFunctions`/async flags. Run `bun run build` and confirm `build/index.js`.
2. Add `src/routes/healthz/+server.ts` → `GET` returns `200` `ok` (cheap liveness; no DB call, so
   Traefik/health stays green even if DB is briefly reconnecting). Optionally a `/healthz/ready` that
   does a trivial `SELECT 1` via the ORM for the post-deploy readiness gate.
3. Add `Dockerfile` (multi-stage, bun base):
   - builder stage: `oven/bun`, `COPY package.json bun.lock`, `bun install --frozen-lockfile`,
     `COPY . .`, `bun run contract:emit` (defensive), `bun run build`.
   - runtime stage: bun base, copy `build/`, `node_modules/`, `migrations/`, `src/prisma/`,
     `scripts/`, `tools/bls-ingest/out/ingredients.json`, `package.json`. Keep `prisma-next` available
     (don't prune dev deps) so `bunx prisma-next migrate` runs at deploy.
   - `EXPOSE 3000`; `ENV PORT=3000 HOST=0.0.0.0`; `HEALTHCHECK` curling `/healthz`;
     `CMD ["bun", "./build/index.js"]`.
4. Add `.dockerignore` (`.git`, `node_modules` from host, `.env*`, `.envs/*` except examples, `tmp`,
   caches, `.svelte-kit`).
5. Local image smoke test against a disposable Postgres:
   ```bash
   docker build -t schlemmbot:local .
   # point DATABASE_URL at a throwaway DB, run migrate+seed, then the app; curl /healthz
   ```

**Manual test:** image builds; container serves the app on its port; `/healthz` → 200; logging in +
ingredient search work end-to-end against the container's DB.

**Commit (after preview):** `Feature(deploy): adapter-node, production Dockerfile, /healthz`
Files: `svelte.config.js`, `package.json`, `bun.lock`, `Dockerfile`, `.dockerignore`,
`src/routes/healthz/+server.ts`.

---

### Phase 4 — Production compose + env layout

**Goal:** `docker-compose.prod.yml` that joins the shared `proxy` network and a per-purpose `.envs`
layout mirroring PHD.

Steps:
1. `docker-compose.prod.yml` (`name: schlemmbot`):
   - `app`: `build: .`, `restart: unless-stopped`, `env_file: [.envs/.app.prod, .envs/.postgres.prod]`,
     `depends_on: db (service_healthy)`, `networks: [proxy, default]`, `deploy.resources.limits`
     (e.g. cpus 1.0 / mem 512M), and Traefik labels with a **schlemmbot-prefixed** router/service
     name and `Host(`${APP_DOMAIN}`)`, both `web` and `websecure` (letsencrypt resolver). Mirror PHD's
     label block exactly, single service.
   - `db`: `postgres:17-alpine`, `env_file: .envs/.postgres.prod`, `volumes: pgdata`, healthcheck
     (`pg_isready`), `restart: unless-stopped`, `default` network only (no Traefik labels).
   - `networks: { proxy: { external: true }, default: {} }`; `volumes: { pgdata: }`.
2. Env files under `.envs/` (`.gitignore` already tracks only `*.example`):
   - `.envs/.compose.prod.example` — `APP_DOMAIN=schlemmbot.example.com` (compose-level `${...}`
     substitution for the Traefik label).
   - `.envs/.app.prod.example` — `APP_ENV=production`,
     `DATABASE_URL=postgresql://schlemmbot:CHANGEME@db:5432/schlemmbot`, `BETTER_AUTH_SECRET=CHANGEME`,
     `BETTER_AUTH_URL=https://schlemmbot.example.com`, `ANTHROPIC_API_KEY=` + model vars.
   - `.envs/.postgres.prod.example` — `POSTGRES_USER/PASSWORD/DB` (DB name/user must match the
     `DATABASE_URL` above).
   - Document the **mandatory `--env-file .envs/.compose.prod`** at compose `up`/`exec` time (PHD's
     hard-won lesson: without it, Traefik labels resolve to blanks and routing silently breaks).

**Manual test:** `docker compose --env-file .envs/.compose.prod -f docker-compose.prod.yml config`
renders with `${APP_DOMAIN}` substituted and no blank Traefik rules. (Use a temporary local
`.compose.prod` copied from the example for this check; don't commit real secrets.)

**Commit (after preview):** `Feature(deploy): production compose + .envs layout`
Files: `docker-compose.prod.yml`, `.envs/*.example`.

---

### Phase 5 — Deploy scripts + GitHub Actions

**Goal:** the three VPS-side scripts and the tag-triggered workflow, customized for schlemmbot.

Steps (copy from `~/dev/github/vps-infra/scripts/templates/` and adapt — mirror PHD's filled-in
versions):
1. `scripts/pre-deploy.sh` — `DEPLOY_DIR=/opt/apps/schlemmbot`; validate `docker-compose.prod.yml`,
   `Dockerfile`, and `.envs/.compose.prod`, `.envs/.app.prod`, `.envs/.postgres.prod` exist; git
   fetch + checkout the `v*` tag (keep the tag-format guard).
2. `scripts/deploy.sh` — `down` → `up -d --build --remove-orphans` **with
   `--env-file .envs/.compose.prod`** → health-poll containers. Copy PHD's structure verbatim, change
   `DEPLOY_DIR` and log file name.
3. `scripts/post-deploy.sh` — the migration slot. After `up`:
   ```bash
   docker compose --env-file .envs/.compose.prod -f docker-compose.prod.yml exec -T app bunx prisma-next migrate
   docker compose --env-file .envs/.compose.prod -f docker-compose.prod.yml exec -T app bun run db:seed:ingredients
   curl -fsS "https://${APP_DOMAIN}/healthz" >/dev/null   # readiness
   docker image prune -f
   ```
   (`migrate` reads `DATABASE_URL` from the container env → the `db` service. The seed is idempotent.
   Do **not** run `db:seed` recipes in prod.) Source `.envs/.compose.prod` for `${APP_DOMAIN}` like
   PHD does.
4. `.github/workflows/deploy.yml` — copy the template; `test` job runs `bun install` + `bun run check`
   + `bun run test:db` (needs a Postgres service container with a test DB + `DATABASE_URL`); deploy
   job SSHes the three scripts. Keep the SHA-pinned `webfactory/ssh-agent` and `VPS_HOST_KEY`
   pinning. Repo name `schlemmbot` drives `/opt/deployment-scripts/schlemmbot/`.

**Manual test:** `bash -n` each script (syntax); workflow YAML validates; dry-read the commands
against PHD's working versions for parity. (Real execution happens in Phase 7 on the VPS.)

**Commit (after preview):** `Feature(deploy): VPS deploy scripts + tag-triggered GitHub Actions`
Files: `scripts/{pre-deploy,deploy,post-deploy}.sh`, `.github/workflows/deploy.yml`.

---

### Phase 6 — Docs, ADRs, learning notes

**Goal:** keep architecture docs truthful (AGENTS.md rule: update docs in the same change).

Steps:
1. **New ADR 0009 — VPS deployment & migration-at-deploy.** Record: vps-infra/Traefik pattern,
   tag-triggered CI, `migrate`-then-seed in post-deploy, no runtime-apply (Prisma Next limitation),
   adapter-node-under-bun choice. Link ADR 0001/0003/0008.
2. **ADR 0008 update:** the parked migration adoption is now done — pg_trgm lives in a migration;
   `ensureTrigramSearch()` retained as test/idempotent fallback. Fix the stale branch name
   (`prisma-migrations-and-deploy` → this branch) at line ~67.
3. **ADR 0001 update:** add the `production` profile's deploy mechanism now that it's concrete; note
   migrate-first is the path for all profiles (agent PGlite included — pg_trgm verified under PGlite).
4. **ADR 0003 update:** note `prisma-next` CLI runs `migrate` at deploy inside the prod image; classic
   prisma remains dev-only.
5. Update the **problem brief** status header to "Resolved by `2026-06-10-migration-hardening-and-vps-deploy.md`".
6. Add a **learning-doc entry** (per the defer-teaching-to-learning-doc rule) explaining: dev→ship
   baseline two-bundle emission, why pg_trgm is `rawSql` not `createIndex`, and migrate-vs-db-update.
7. `bun run docs:check` (multi-agent doc compatibility gate).

**Manual test:** `bun run docs:check` passes; cross-links resolve.

**Commit (after preview):** `Docs: ADR 0009 VPS deploy; update ADR 0001/0003/0008; resolve migration brief`

---

### Phase 7 — VPS onboarding runbook (owner-run, manual; not a code commit)

**Goal:** the one-time manual steps to bring schlemmbot onto the VPS, written as a checklist doc
(`docs/deploy/vps-onboarding.md`) so it's repeatable. The owner executes these on the VPS; an agent
does not SSH to prod.

Checklist (from `VPS_SETUP_GUIDE.md` §12, adapted):
1. **DNS:** A record `${APP_DOMAIN}` → VPS IP; wait for propagation.
2. **Clone:** `cd /opt/apps && sudo -u github-actions git clone <repo> schlemmbot`.
3. **Ship secrets:** `scp` the three `.envs/.*.prod` files; then on VPS
   `sudo chown root:root .envs/.*.prod && sudo chmod 600 .envs/.*.prod && sudo chmod +t .envs`
   (sticky bit; never `chown -R root:root .envs/`).
4. **Deploy scripts:** copy `scripts/*.sh` → `/opt/deployment-scripts/schlemmbot/`, `chown root:root`,
   `chmod 755`; add the sudoers entry for these scripts.
5. **GitHub secrets:** `VPS_HOST/PORT/USER/SSH_KEY/HOST_KEY` (capture host key from two sources and
   compare).
6. **First deploy:** push a `v0.1.0` tag (or `workflow_dispatch`); watch the Action; confirm
   `migrate` ran, ingredients seeded, `/healthz` 200, Traefik route live (`curl -I https://${APP_DOMAIN}`).
7. **Rollback note:** redeploy a prior tag; DB migrations are forward-only (document the
   restore-from-backup path for destructive changes).

**Manual test:** first tagged deploy reaches a green app over HTTPS with working auth + ingredient
search.

---

## Risks & mitigations

- **adapter-node × experimental remoteFunctions/async** — verify the build + a remote-function route
  (inventory list) in Phase 3 before deploy wiring; fall back to `svelte-adapter-bun` if needed.
- **Baseline plan surprises** (`HASH_NOT_IN_GRAPH`, `SNAPSHOT_MISSING`) — expected; recover per the
  migrations skill, on the scratch DB, never improvise on a live DB.
- **`PN-MIG-5002` no-op self-edge** — a pg_trgm-only migration has `from == to` (raw SQL doesn't move
  the contract hash) and is rejected. Resolution: fold pg_trgm into the baseline edge (decision #2),
  not a standalone migration. Do not work around it with a `dataTransform` carrying DDL.
- **`db init` bypasses raw ops** — `db init` stamps a DB at the contract hash directly, so the
  baseline's `createExtension`/`rawSql` pg_trgm ops never run on a `db init`'d DB. Deploy and
  `db:reset` must reach the schema via `migrate` from an **empty** DB. If `db init` is ever used, the
  seed's `ensureTrigramSearch()` is the only thing that then provisions pg_trgm.
- **`--env-file` omission at compose up/exec** — silently blanks Traefik labels. Every compose
  invocation in deploy/post-deploy scripts must pass it (PHD's documented trap).
- **Migrate runs against the prod `db` service via `exec`** — the app container must be `up` and have
  the CLI + migration packages; the Dockerfile keeps both. If `exec` timing races the app boot, switch
  to `docker compose run --rm app bunx prisma-next migrate` (one-shot) before health checks.
- **Forward-only migrations** — no down-migrations; destructive schema changes need the
  keep/backfill/drop or `rawSql RENAME` pattern (migrations skill) + a DB backup before deploy.

## Out of scope (deferred, per brief gaps that aren't needed for "simple stable deploy")

- Migration squashing; in-contract rename hints (use the documented `rawSql`/two-migration patterns
  when a rename arises).
- Formalizing the raw-SQL hatch into a typed helper (locked: keep minimal).
- Staging/preview environment (add a fourth profile only if hosting grows one).
- Per-worktree agent Docker Postgres (ADR 0001 open point) — unchanged; pg_trgm works under PGlite.

## Execution order recap

Phase 0 (scratch) → 1 (migrations) → 2 (dev migrate-first) → 3 (container) → 4 (compose/env) →
5 (deploy scripts/CI) → 6 (docs) → 7 (VPS onboarding, owner-run). One commit per phase, preview each
diff first.
