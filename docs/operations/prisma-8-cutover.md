# Production Cutover To Prisma ORM 8 And PostgreSQL 18

One-time manual procedure for the first Prisma ORM 8 release ([ADR 0013](../decisions/0013-prisma-orm-8.md)). Prisma 8 cannot adopt the old Prisma Next database, so its rows are copied into a new PostgreSQL 18 database on the new volume `schlemmbot_pgdata18`. The old volume `schlemmbot_pgdata` is only read and stays untouched.

**Do not push a `v*` tag before step 6.** A tag deploy would start the app on the empty new database.

Merge the release first and note its commit as `<SHA>`. Expect a few minutes of downtime.

## Steps

Connect to the VPS and work in one root shell:

```bash
sudo -i
cd /opt/apps/schlemmbot
C="docker compose --env-file .envs/.compose.prod -f docker-compose.prod.yml"
PSQL='psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
COUNTS='SELECT (SELECT count(*) FROM "user") AS users, (SELECT count(*) FROM recipe) AS recipes, (SELECT count(*) FROM message) AS messages, (SELECT count(*) FROM "inventoryItem") AS inventory'
```

1. **Stop writes.** The old database keeps running:

   ```bash
   $C stop app
   ```

2. **Dump the rows and note the counts.** This file is also the backup:

   ```bash
   mkdir -p -m 700 /opt/backups/schlemmbot
   DUMP=/opt/backups/schlemmbot/legacy-data.sql.gz
   (umask 077; $C exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --data-only --schema=public --no-owner --no-privileges' | gzip > "$DUMP")
   gzip -t "$DUMP" && ls -lh "$DUMP"
   $C exec -T db sh -c "$PSQL -c '$COUNTS'"
   ```

   Stop here if the dump command printed an error or the file is empty. Copy the file off the server before continuing.

3. **Stop the old stack and check out the release.** Use the account that owns the checkout (the deploy user):

   ```bash
   $C down --timeout 30
   sudo -u <DEPLOY_USER> git fetch --tags origin
   sudo -u <DEPLOY_USER> git checkout <SHA>
   ```

4. **Start PostgreSQL 18 and apply the Prisma 8 baseline:**

   ```bash
   $C up -d --wait db
   $C build --pull
   $C run --rm -T migrate
   ```

5. **Load the rows and verify.** The import is one transaction and stops at the first error, leaving the new database empty:

   ```bash
   gunzip -c "$DUMP" | $C exec -T db sh -c "$PSQL -q --single-transaction" > /dev/null
   $C exec -T db sh -c "$PSQL -c '$COUNTS'"
   $C run --rm --no-deps -T migrate bunx prisma db verify
   ```

   The counts must match step 2. Timestamps are rounded to milliseconds, which the app never exceeded. On any error or mismatch, go to *Rollback*.

6. **Start the app and check it.** This also runs the idempotent ingredient seed, which creates the search indexes:

   ```bash
   $C up -d
   ```

   In the browser, sign in with a real account and open recipes, a recipe chat, inventory, preferences and an existing share link.

7. **Push the `v*` tag for `<SHA>`**, for example `v0.0.9-prisma8` (the suffix allows only letters and digits). The normal deploy then repeats the same no-op steps and restarts the stack once. If the workflow fails, the app that is already running on the new database keeps its data; a failure in the test job leaves it running untouched.

## Rollback

**Until new data is written (before step 6),** nothing has changed for the old database:

```bash
$C down
sudo -u <DEPLOY_USER> git checkout <previous tag>
$C up -d --build
```

`--build` is required: without it, Compose starts the new Prisma 8 images on the old database. To retry, delete the new volume with `docker volume rm schlemmbot_pgdata18` and start again from step 1.

**After the app has taken new writes,** they exist only in PostgreSQL 18. Falling back would lose them, so fix forward instead.

## Afterwards

Once the release has run without problems for a while (for example one week):

1. Keep `legacy-data.sql.gz` off the server if you want a long-term copy, then delete it from `/opt/backups/schlemmbot`.
2. Delete the old volume: `docker volume rm schlemmbot_pgdata`. Until then, avoid `docker volume prune`: it would remove the fallback.
3. Delete this runbook in a small docs PR.

## Local Development Databases

`docker-compose.yml` (dev profile) also moved to PostgreSQL 18 on `schlemmbot_pgdata18`. After pulling, run `bun run db:docker`, `bun run db:migrate` and `bun run db:seed:ingredients`. The old local `schlemmbot_pgdata` volume is ignored and can be deleted. Agent mode is unaffected.
