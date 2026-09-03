# ADR 0009: VPS Deployment and Migration-at-Deploy

## Status

Accepted (2026-06-10). Amended (2026-06-11): migrate/seed moved from post-deploy to pre-app
one-shots; image split into runtime/migrate/seed; readiness `/healthz`; non-root + log rotation;
floating tags with per-deploy pulls. Implements the plan
[`../plans/2026-06-10-migration-hardening-and-vps-deploy.md`](../plans/2026-06-10-migration-hardening-and-vps-deploy.md).
Builds on the runtime profiles from [`0001-runtime-profiles.md`](./0001-runtime-profiles.md),
the ORM choice from [`0013-prisma-orm-8.md`](./0013-prisma-orm-8.md),
and the ingredient search infra from [`0008-ingredient-reference-data.md`](./0008-ingredient-reference-data.md).

## Context

The application needs a concrete production deployment path. The `vps-infra` pattern (shared Traefik
on an external `proxy` Docker network, per-project `docker-compose.prod.yml`, tag-triggered GitHub
Actions running three VPS-side scripts) is already proven by `planetary-health-diet`. Reviewed
Prisma ORM 8 migrations must run before the app starts.

## Decision

**Deploy target: VPS via `vps-infra` pattern.** Single SvelteKit app (no api+web split), one
`docker-compose.prod.yml` (`name: schlemmbot`), joining the shared external `proxy` network for
Traefik routing. Per-project `.envs/` layout mirrors PHD: `.compose.prod` (compose-level
`${APP_DOMAIN}` substitution), `.app.prod` (app runtime env), `.postgres.prod` (DB credentials).

**Adapter: `@sveltejs/adapter-node` under bun.** The built output (`build/index.js`) runs via
`bun ./build/index.js` in the container. `adapter-auto` can't target a self-hosted container.
`svelte-adapter-bun` is the fallback if `remoteFunctions` + async runtime misbehave at build.

**Migration at deploy: pre-app one-shot services (amended 2026-06-11).** `migrate` and `seed`
are one-shot compose services ordered `db → migrate → seed → app`, so the schema and reference
data are ready *before* the app serves traffic. `app` gates on `seed` completing
(`service_completed_successfully`); any non-zero exit stops the chain and fails `up` loudly.
Originally these ran in post-deploy via `docker compose exec` into the live app container — that
served traffic against an unmigrated DB and depended on the app image carrying the seed. The
`prisma` CLI and `prisma.config.ts` live in the `migrate` image, not the app image. The one-shot
runs `bun run db:migrate`, replaying the committed Prisma 8 graph before application startup.

**Three image targets.** The Dockerfile splits into `runtime` (the app: `build/` + `node_modules`
only — the DB contract is bundled into `build/`), `migrate` (`runtime` + config/contract/migrations),
and `seed` (`runtime` + the seed script and its `src/lib` deps). Each service carries only its own
inputs.

**Readiness `/healthz`.** The endpoint pings the DB (`SELECT 1`) and returns 503 on failure, so the
container HEALTHCHECK and `deploy.sh` gate fail on an unreachable/unmigrated DB instead of reporting
healthy.

**Hardening.** Containers run as the non-root `bun` user. `json-file` log rotation (10m × 3) on
`app`/`db`. Base images use floating tags (not digest-pinned); `deploy.sh` does `build --pull` +
`pull --ignore-buildable` each deploy to pick up security patches, falling back to cache on failure.
HTTP→HTTPS redirect is handled globally by the shared `vps-infra` Traefik (`web`→`websecure`
entrypoint redirect), so the app only declares its `web`/`websecure` routers — no per-app middleware
(matches PHD and the `dozzle` reference).

**`pg_trgm` in the baseline migration.** The extension and GIN trigram indexes are part of the new
Prisma 8 `null→contract` baseline. `ensureTrigramSearch()` stays as the idempotent fallback in the
seed and tests. The superseded Prisma Next graph is archived under
`docs/archive/prisma-next-migrations/` and is not shipped as the active migration graph.

**Existing production database adoption.** Before the first Prisma 8 deploy, operators back up the
database with `scripts/backup-production-db.sh`, require its isolated restore rehearsal to pass,
and copy the dump plus checksum off-host. They then run `bun run db:verify` and expect only the
old-marker mismatch, run the one-time `bunx prisma db sign` (which verifies schema before updating
the marker), and require a successful second `bun run db:verify`. Normal and subsequent deploys run
`bun run db:migrate`; they never sign. Fresh databases skip signing and replay the new baseline directly.

**`--env-file` is mandatory.** Every `docker compose` invocation in deploy/post-deploy scripts
passes `--env-file .envs/.compose.prod`. Without it, Traefik labels resolve to blanks and routing
silently breaks (PHD's documented trap).

## Consequences

- Production deploy is: push a `v*` tag → GitHub Actions SSHes three scripts → app is live.
- `migrate` and `seed` run as pre-app one-shots; `app` only starts once they succeed. No
  runtime-apply. `migrate`/`seed` containers show `Exited (0)` on a healthy stack.
- Forward-only migrations; destructive schema changes need keep/backfill/drop.
- The Prisma 8 CLI ships in the `migrate` image (dev deps not pruned); the app image is lean.
- post-deploy.sh no longer migrates/seeds — it only verifies `/healthz`, prunes, and reports.

## Related

- ADR 0001 (runtime profiles — production deploy mechanism)
- ADR 0013 (Prisma ORM 8 — contract, runtime, migration graph, and one-time marker adoption)
- ADR 0008 (ingredient reference data — pg_trgm migration adoption)
