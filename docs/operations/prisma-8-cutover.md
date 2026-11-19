# Production Cutover To Prisma ORM 8 And PostgreSQL 18

The first `v*` tag containing [ADR 0013](../decisions/0013-prisma-orm-8.md) uses the normal deploy workflow. It starts PostgreSQL 18.7 on a new, empty `schlemmbot_pgdata18` volume, applies the Prisma 8 baseline, seeds the ingredient reference data, then starts the app. There is no manual deployment or data transfer. Existing accounts and user data do not appear in the new database; users must register again.

## Before the release

- Confirm `schlemmbot_pgdata18` does not already exist on the production host. If it does, stop and investigate rather than deleting it.
- Preserve `schlemmbot_pgdata`, the old PostgreSQL 17 volume. Do not mount it on PostgreSQL 18, run `docker compose down -v`, or prune volumes.

## After the release

- Confirm `migrate` and `seed` exited with code 0 and that `https://<APP_DOMAIN>/healthz` returns 200. Register and sign in with a test account to check the full application path.
- Subsequent releases reuse `schlemmbot_pgdata18`; when the contract is unchanged, migrate is a no-op and the ingredient seed is idempotent. Keep the old volume intact.

If the cutover fails before any new user writes, the previous release can be restored with its original PG17 volume and images rebuilt from the previous release. This does not require deleting either volume. Once the PG18 app has accepted writes, they are not present in PG17; fix forward rather than switching back and losing those writes.

## Local development

The Docker dev profile also starts PostgreSQL 18.7 on `pgdata18`, not the old PG17 volume. Run `bun run db:docker`, `bun run db:migrate`, and `bun run db:seed:ingredients` with your local dev configuration. Prisma Dev agent mode is unchanged.
