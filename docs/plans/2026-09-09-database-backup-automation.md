# Database Backup Automation

## Status

Deferred. The current first step provides manual, explicit backup and restore commands only; see
[`../operations/production-database-backup.md`](../operations/production-database-backup.md).

## Later Scope

After a real PostgreSQL 17 backup has been copied off-host and restored successfully into an isolated
local database:

1. Agree the operator account, local backup directory and retention period.
2. Add one scheduled cron invocation of the existing backup command.
3. Configure an operator-owned rclone WebDAV remote for Nextcloud; keep credentials outside Git and
   logs.
4. Upload only completed `db_*.sql.gz` files and define local and remote retention explicitly.
5. Rehearse downloading and restoring one scheduled backup into an isolated database.

## Not Part Of The Current Change

- No cron job, pruning, rclone installation or Nextcloud credentials are added now.
- No restore is automated or run after every backup.
- No backup file or production data is committed to Git.

Implementation requires separate operator approval and the actual VPS/Nextcloud paths.
