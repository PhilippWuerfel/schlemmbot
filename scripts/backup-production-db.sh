#!/usr/bin/env bash
set -Eeuo pipefail

umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
COMPOSE_FILE="${COMPOSE_FILE:-$PROJECT_ROOT/docker-compose.prod.yml}"
COMPOSE_ENV_FILE="${COMPOSE_ENV_FILE:-$PROJECT_ROOT/.envs/.compose.prod}"
DB_SERVICE="${DB_SERVICE:-db}"
BACKUP_DIR="${BACKUP_DIR:-/opt/backups/schlemmbot}"
PARTIAL_FILE=""

log() {
  printf '%s [DB-BACKUP] %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$*"
}

cleanup() {
  if [[ -n "$PARTIAL_FILE" && -f "$PARTIAL_FILE" ]]; then
    rm -f -- "$PARTIAL_FILE"
  fi
}
trap cleanup EXIT

for command in docker gzip gunzip; do
  if ! command -v "$command" >/dev/null 2>&1; then
    log "ERROR: Required command not found: $command"
    exit 1
  fi
done

COMPOSE=(
  docker compose
  --project-directory "$PROJECT_ROOT"
  --env-file "$COMPOSE_ENV_FILE"
  -f "$COMPOSE_FILE"
)

ensure_database_running() {
  if [[ ! -f "$COMPOSE_FILE" || ! -f "$COMPOSE_ENV_FILE" ]]; then
    log "ERROR: Compose file or Compose environment file not found"
    exit 1
  fi

  local container
  container="$("${COMPOSE[@]}" ps -q "$DB_SERVICE")"
  if [[ -z "$container" || "$(docker inspect --format '{{.State.Running}}' "$container")" != "true" ]]; then
    log "ERROR: Database service '$DB_SERVICE' is not running"
    exit 1
  fi
}

latest_backup() {
  ls -t "$BACKUP_DIR"/db_*.sql.gz 2>/dev/null | head -1 || true
}

resolve_backup() {
  local target="$1"
  if [[ "$target" == "latest" ]]; then
    latest_backup
  elif [[ "$target" = /* ]]; then
    printf '%s\n' "$target"
  else
    printf '%s\n' "$BACKUP_DIR/$target"
  fi
}

create_backup() {
  ensure_database_running
  mkdir -p "$BACKUP_DIR"
  chmod 700 "$BACKUP_DIR"

  local timestamp final_file
  timestamp="$(date -u '+%Y-%m-%d_%H%M%S')"
  final_file="$BACKUP_DIR/db_$timestamp.sql.gz"
  PARTIAL_FILE="$BACKUP_DIR/.db_$timestamp.$$.partial"

  if [[ -e "$final_file" ]]; then
    log "ERROR: Refusing to overwrite $final_file"
    exit 1
  fi

  log "Creating transactionally consistent PostgreSQL backup"
  if ! "${COMPOSE[@]}" exec -T "$DB_SERVICE" sh -eu -c \
    'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges --clean --if-exists' \
    | gzip > "$PARTIAL_FILE"; then
    log "ERROR: Backup failed"
    exit 1
  fi

  if ! gzip -t "$PARTIAL_FILE"; then
    log "ERROR: Backup compression check failed"
    exit 1
  fi

  mv "$PARTIAL_FILE" "$final_file"
  PARTIAL_FILE=""
  chmod 600 "$final_file"
  log "Backup complete: $final_file"
  printf 'BACKUP_PATH=%s\n' "$final_file"
}

restore_backup() {
  local target="${1:-latest}" backup_file confirm
  backup_file="$(resolve_backup "$target")"
  if [[ ! -f "$backup_file" ]]; then
    log "ERROR: Backup not found: $backup_file"
    exit 1
  fi
  if ! gzip -t "$backup_file"; then
    log "ERROR: Backup compression check failed: $backup_file"
    exit 1
  fi

  ensure_database_running
  printf 'WARNING: This restores %s into Compose service %s.\n' "$backup_file" "$DB_SERVICE"
  read -r -p "Type 'yes' to continue: " confirm
  if [[ "$confirm" != "yes" ]]; then
    log "Restore aborted"
    exit 0
  fi

  log "Restoring $backup_file"
  if ! gunzip -c "$backup_file" \
    | "${COMPOSE[@]}" exec -T "$DB_SERVICE" sh -eu -c \
      'exec psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'; then
    log "ERROR: Restore failed"
    exit 1
  fi
  log "Restore complete"
}

list_backups() {
  mkdir -p "$BACKUP_DIR"
  chmod 700 "$BACKUP_DIR"
  printf 'Backups in %s:\n' "$BACKUP_DIR"
  local backup
  backup="$(latest_backup)"
  if [[ -z "$backup" ]]; then
    printf '  (none)\n'
  else
    ls -lh "$BACKUP_DIR"/db_*.sql.gz
  fi
}

case "${1:-backup}" in
  backup)
    create_backup
    ;;
  --restore)
    restore_backup "${2:-latest}"
    ;;
  --list)
    list_backups
    ;;
  --help|-h)
    cat <<'HELP'
Usage:
  scripts/backup-production-db.sh
  scripts/backup-production-db.sh --list
  scripts/backup-production-db.sh --restore [latest|FILENAME|/absolute/path]

Configuration:
  COMPOSE_FILE       Compose file (default: docker-compose.prod.yml)
  COMPOSE_ENV_FILE   Compose interpolation env (default: .envs/.compose.prod)
  DB_SERVICE         Database service (default: db)
  BACKUP_DIR         Private backup directory (default: /opt/backups/schlemmbot)
HELP
    ;;
  *)
    log "ERROR: Unknown option: $1"
    exit 1
    ;;
esac
