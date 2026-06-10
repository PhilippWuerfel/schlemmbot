# ADR 0009: VPS Deployment and Migration-at-Deploy

## Status

Accepted (2026-06-10). Implements the plan
[`../plans/2026-06-10-migration-hardening-and-vps-deploy.md`](../plans/2026-06-10-migration-hardening-and-vps-deploy.md).
Builds on the runtime profiles from [`0001-runtime-profiles.md`](./0001-runtime-profiles.md),
the ORM choice from [`0003-prisma-next-orm.md`](./0003-prisma-next-orm.md),
and the ingredient search infra from [`0008-ingredient-reference-data.md`](./0008-ingredient-reference-data.md).

## Context

The application needs a concrete production deployment path. The `vps-infra` pattern (shared Traefik
on an external `proxy` Docker network, per-project `docker-compose.prod.yml`, tag-triggered GitHub
Actions running three VPS-side scripts) is already proven by `planetary-health-diet`. Prisma Next
has no runtime-apply migration pattern — migrations must run before the app starts.

## Decision

**Deploy target: VPS via `vps-infra` pattern.** Single SvelteKit app (no api+web split), one
`docker-compose.prod.yml` (`name: schlemmbot`), joining the shared external `proxy` network for
Traefik routing. Per-project `.envs/` layout mirrors PHD: `.compose.prod` (compose-level
`${APP_DOMAIN}` substitution), `.app.prod` (app runtime env), `.postgres.prod` (DB credentials).

**Adapter: `@sveltejs/adapter-node` under bun.** The built output (`build/index.js`) runs via
`bun ./build/index.js` in the container. `adapter-auto` can't target a self-hosted container.
`svelte-adapter-bun` is the fallback if `remoteFunctions` + async runtime misbehave at build.

**Migration at deploy: `prisma-next migrate` in post-deploy.** The post-deploy script runs
`bunx prisma-next migrate` then `bun run db:seed:ingredients` inside the app container via
`docker compose exec -T`. The `prisma-next` CLI is available in the prod image (dev deps kept).
This does not violate ADR 0003 — classic `prisma`/`@prisma/dev` remains dev-only; `prisma-next`
is the contract tooling.

**`pg_trgm` in the baseline migration.** The extension and GIN trigram indexes ride the
`null→contract` baseline edge because Prisma Next 0.13 rejects standalone same-hash migrations
(`PN-MIG-5002`) without a `dataTransform`. `ensureTrigramSearch()` stays as the idempotent
fallback in the seed and tests.

**`--env-file` is mandatory.** Every `docker compose` invocation in deploy/post-deploy scripts
passes `--env-file .envs/.compose.prod`. Without it, Traefik labels resolve to blanks and routing
silently breaks (PHD's documented trap).

## Consequences

- Production deploy is: push a `v*` tag → GitHub Actions SSHes three scripts → app is live.
- `migrate` runs at deploy inside the prod image; no runtime-apply, no separate migration service.
- Forward-only migrations; destructive schema changes need keep/backfill/drop or backup+restore.
- The `prisma-next` CLI is a production image dependency (dev deps not pruned).

## Related

- ADR 0001 (runtime profiles — production deploy mechanism)
- ADR 0003 (Prisma Next — CLI at deploy)
- ADR 0008 (ingredient reference data — pg_trgm migration adoption)
