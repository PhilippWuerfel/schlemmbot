# Production Database Backup

Use `scripts/backup-production-db.sh` before the one-time Prisma 8 database signing operation and
before any other high-risk production database change. This is an operator-triggered safety backup;
scheduled backups and retention remain the responsibility of the shared VPS infrastructure.

The script:

- reads the running `db` service from the production Compose project
- creates a transactionally consistent PostgreSQL custom-format dump without stopping the app
- writes the dump with owner-only permissions under `/opt/backups/schlemmbot` by default
- requires a conservative free-space margin before writing the dump or temporary restore
- verifies that `pg_restore` can read the archive
- restores it into a temporary network-isolated, CPU/memory-limited container using the production database's PostgreSQL image
- checks that the restored `user` and `recipe` tables exist
- writes a SHA-256 checksum and removes the temporary restore container
- keeps the canonical backup directory root-controlled and creates a separate owner-only SCP copy for the invoking SSH user when run through `sudo`

It does not upload or delete backups. Copy the resulting dump and checksum away from the VPS and
manage retention separately.

## Upload And Run

From the local Prisma 8 checkout:

```bash
scp -P <VPS_PORT> scripts/backup-production-db.sh <VPS_USER>@<VPS_HOST>:/tmp/
ssh -p <VPS_PORT> <VPS_USER>@<VPS_HOST> \
  'chmod 700 /tmp/backup-production-db.sh && sudo /tmp/backup-production-db.sh'
```

Defaults:

| Argument | Default | Purpose |
|---|---|---|
| first | `/opt/apps/schlemmbot` | Directory containing `docker-compose.prod.yml` and `.envs/` |
| second | `/opt/backups/schlemmbot` | Directory receiving the dump and checksum |
| third | `<sudo user's home>/schlemmbot-backups` | Optional directory receiving the SCP copy |

Pass all three arguments when the VPS uses different paths:

```bash
sudo /tmp/backup-production-db.sh <DEPLOY_DIR> <BACKUP_DIR> <SCP_EXPORT_DIR>
```

The command succeeds only after a complete restore rehearsal. Its final output contains:

```txt
BACKUP_PATH=/opt/backups/schlemmbot/schlemmbot-<run ID>.dump
CHECKSUM_PATH=/opt/backups/schlemmbot/schlemmbot-<run ID>.dump.sha256
SCP_PATH=/home/<VPS_USER>/schlemmbot-backups/schlemmbot-<run ID>.dump
SCP_CHECKSUM_PATH=/home/<VPS_USER>/schlemmbot-backups/schlemmbot-<run ID>.dump.sha256
SHA256=<checksum>
```

## Copy Off The VPS

Copy both files to a separate trusted machine or backup destination:

```bash
scp -P <VPS_PORT> \
  <VPS_USER>@<VPS_HOST>:/home/<VPS_USER>/schlemmbot-backups/schlemmbot-<run-ID>.dump \
  <VPS_USER>@<VPS_HOST>:/home/<VPS_USER>/schlemmbot-backups/schlemmbot-<run-ID>.dump.sha256 \
  ./
sha256sum --check schlemmbot-<run-ID>.dump.sha256
```

When invoked with `sudo`, the script leaves the canonical backup root-owned and copies the two files
to the owner-only `SCP_PATH` directory belonging to `SUDO_USER`. Delete that transfer copy after its
checksum passes off-host; retain the canonical backup according to the infrastructure policy. When
invoked directly as root, pass an explicit third argument or use an administrator-approved transfer
method. Do not weaken backup permissions globally.

The restore rehearsal consumes extra disk, CPU, and memory on the VPS. The script checks for three
times the source database size plus 1 GiB of free space on both the backup and Docker filesystems and
limits the temporary container to 0.5 CPU, 512 MiB memory, and 256 processes. Run it while the host has
adequate operational headroom; the capacity check cannot predict all concurrent production load.

## Prisma 8 Production Sequence

1. Run the backup script and require `Backup and restore verification succeeded`.
2. Copy the dump and checksum off the VPS and verify the checksum there.
3. Record the backup path, checksum, timestamp, environment, and current deployed commit or tag.
4. Follow `prisma.md` to run the initial `db:verify`; only the documented old-marker mismatch is expected.
5. Run the one-time `bunx prisma db sign` and require the second `db:verify` to pass.
6. Start the normal Prisma 8 deployment.

Stop before signing if the dump or restore rehearsal fails, the checksum cannot be verified off-host,
or the initial Prisma verification reports structural schema drift.
