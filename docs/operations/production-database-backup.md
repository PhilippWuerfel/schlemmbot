# Production Database Backup And Restore

Use `scripts/backup-production-db.sh` before a high-risk production database change. Backup and
restore are deliberately separate operator commands: creating a backup does not start another
database or restore data automatically.

This first version keeps private gzip files only. Scheduling, retention and remote synchronization
are deferred to
[`../plans/2026-09-09-database-backup-automation.md`](../plans/2026-09-09-database-backup-automation.md).

## What The Script Does

A backup:

- locates the running `db` service through the repository's Docker Compose configuration
- runs `pg_dump` inside that container using its `POSTGRES_USER` and `POSTGRES_DB`
- creates a transactionally consistent, owner-independent plain SQL dump compressed with gzip
- writes to a private partial file, checks it with `gzip -t`, then renames it to
  `db_<timestamp>.sql.gz`
- leaves no completed backup when `pg_dump` or gzip fails

A restore:

- requires a separate `--restore` command and explicit `yes` confirmation
- checks gzip integrity before changing the target
- pipes the SQL into the selected Compose `db` service with `psql -v ON_ERROR_STOP=1`
- exits on the first SQL error and does not print `Restore complete` on failure

Restoration is destructive and previously executed SQL is not automatically rolled back. Use it only
against a fresh isolated database explicitly selected by the operator, then validate its data.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `COMPOSE_FILE` | `<repository>/docker-compose.prod.yml` | Compose file containing the database service |
| `COMPOSE_ENV_FILE` | `<repository>/.envs/.compose.prod` | Compose interpolation environment |
| `COMPOSE_PROJECT_NAME` | Compose file/default project | Select an explicitly named Compose project |
| `DB_SERVICE` | `db` | Compose database service |
| `BACKUP_DIR` | `/opt/backups/schlemmbot` | Private dump directory |

The machine running the command needs Docker with Compose, gzip and gunzip. The script must remain in
this repository's `scripts/` directory because it derives the project directory from its own path.
Every Compose call includes `--project-directory`, `--env-file` and `-f`.

## VPS: Create And Inspect A Backup

These commands run on the VPS from the deployed repository, with the PostgreSQL 17 `db` service
running:

```bash
cd /opt/apps/schlemmbot
sudo scripts/backup-production-db.sh
sudo scripts/backup-production-db.sh --list
```

A successful backup prints its exact path:

```txt
BACKUP_PATH=/opt/backups/schlemmbot/db_<timestamp>.sql.gz
```

The backup directory is mode `700` and completed files are mode `600`. The script does not log
`DATABASE_URL` or database credentials. Record the selected `BACKUP_PATH`; do not treat creation as
a successful restore test.

## VPS: Make A Private Transfer Copy

If `sudo` created a root-owned canonical backup, make one private copy readable by the SSH account
instead of weakening the canonical directory:

```bash
sudo install -m 600 -o <VPS_USER> -g <VPS_GROUP> \
  /opt/backups/schlemmbot/db_<timestamp>.sql.gz \
  ~<VPS_USER>/db_<timestamp>.sql.gz
```

Retain the canonical backup. Delete only this transfer copy after the off-host integrity check.

## Local: Download And Check The Dump

Run these commands from the trusted local machine, not from the VPS:

```bash
scp -P <VPS_PORT> \
  <VPS_USER>@<VPS_HOST>:db_<timestamp>.sql.gz \
  ./
gzip -t db_<timestamp>.sql.gz
```

A successful `gzip -t` checks transfer/compression integrity; it does not prove that the database can
be restored or that application data is correct.

## Local: Restore The Selected Dump Separately

The focused repository integration test checks the mechanics with synthetic fixture data:

```bash
bash scripts/test-backup-production-db.sh
```

It uses the existing development Compose file with task-scoped projects and volumes plus dynamically
allocated loopback ports. It does **not** restore the selected VPS dump.

Before using the backup as a gate for a later database change, prepare a fresh isolated PostgreSQL 17
Compose target on the local machine. Give it a unique project and volume, no application service,
and either no published port or a dynamically allocated loopback port. Use a self-contained Compose
file and an empty or appropriate Compose interpolation file, then run:

```bash
cd /path/to/local/schlemmbot
COMPOSE_PROJECT_NAME=schlemmbot-real-dump-restore \
COMPOSE_FILE=/absolute/path/to/isolated-postgres-17.yml \
COMPOSE_ENV_FILE=/absolute/path/to/isolated-compose.env \
BACKUP_DIR=/absolute/path/to/downloaded-dumps \
  scripts/backup-production-db.sh --restore \
  /absolute/path/to/downloaded-dumps/db_<timestamp>.sql.gz
# Review the displayed source and target, then type: yes
```

After restoration, query representative users, sessions, recipes, inventory and ownership data. Run
schema verification appropriate to the later reviewed change only after the restored data is known
to be correct.

No real VPS dump or old database state has been restored by this repository test, and no production
change has been accepted. The required sequence is: ship this backup-only tooling, create and download
an operator backup, restore and validate that actual dump locally, then separately review any runtime
or Prisma 8 rollout such as [PR 31](https://github.com/PhilippWuerfel/schlemmbot/pull/31).
