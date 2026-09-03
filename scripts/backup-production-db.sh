#!/usr/bin/env bash
set -Eeuo pipefail

umask 077

PROJECT_DIR="${1:-/opt/apps/schlemmbot}"
BACKUP_DIR="${2:-/opt/backups/schlemmbot}"
EXPORT_DIR="${3:-}"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.prod.yml"
COMPOSE_ENV_FILE="$PROJECT_DIR/.envs/.compose.prod"
RESTORE_CONTAINER=""
TEMP_FILE=""

log() {
  printf '%s [DB-BACKUP] %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$*"
}

cleanup() {
  if [[ -n "$TEMP_FILE" && -f "$TEMP_FILE" ]]; then
    rm -f "$TEMP_FILE"
  fi
  if [[ -n "$RESTORE_CONTAINER" ]]; then
    docker rm -f "$RESTORE_CONTAINER" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

for command in awk cut df docker sha256sum stat; do
  if ! command -v "$command" >/dev/null 2>&1; then
    log "ERROR: Required command not found: $command"
    exit 1
  fi
done

if [[ -z "$EXPORT_DIR" && -n "${SUDO_USER:-}" && "$SUDO_USER" != "root" ]]; then
  if ! command -v getent >/dev/null 2>&1; then
    log "ERROR: getent is required to determine the sudo user's export directory"
    exit 1
  fi
  SUDO_HOME="$(getent passwd "$SUDO_USER" | cut -d: -f6)"
  if [[ -z "$SUDO_HOME" ]]; then
    log "ERROR: Could not determine the home directory for $SUDO_USER"
    exit 1
  fi
  EXPORT_DIR="$SUDO_HOME/schlemmbot-backups"
fi

for file in "$COMPOSE_FILE" "$COMPOSE_ENV_FILE"; do
  if [[ ! -f "$file" ]]; then
    log "ERROR: Required deployment file not found: $file"
    exit 1
  fi
done

COMPOSE=(
  docker compose
  --project-directory "$PROJECT_DIR"
  --env-file "$COMPOSE_ENV_FILE"
  -f "$COMPOSE_FILE"
)

DB_CONTAINER="$("${COMPOSE[@]}" ps -q db)"
if [[ -z "$DB_CONTAINER" || "$(docker inspect --format '{{.State.Running}}' "$DB_CONTAINER")" != "true" ]]; then
  log "ERROR: Production database container is not running"
  exit 1
fi

DB_IMAGE="$(docker inspect --format '{{.Config.Image}}' "$DB_CONTAINER")"
mkdir -p "$BACKUP_DIR"
BACKUP_OWNER_UID="$(stat -c '%u' "$BACKUP_DIR")"
if [[ "$BACKUP_OWNER_UID" != "$EUID" ]]; then
  if [[ "$EUID" -eq 0 ]]; then
    chown root:root "$BACKUP_DIR"
  else
    log "ERROR: Backup directory is not owned by the current user: $BACKUP_DIR"
    exit 1
  fi
fi
chmod 700 "$BACKUP_DIR"

TIMESTAMP="$(date -u '+%Y%m%dT%H%M%SZ')"
RUN_ID="$TIMESTAMP-$$-$RANDOM"
BACKUP_FILE="$BACKUP_DIR/schlemmbot-$RUN_ID.dump"
CHECKSUM_FILE="$BACKUP_FILE.sha256"
TEMP_FILE="$(mktemp "$BACKUP_DIR/.schlemmbot-$RUN_ID.XXXXXX")"

DB_SIZE="$(docker exec "$DB_CONTAINER" sh -eu -c \
  'exec psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT pg_database_size(current_database())"')"
if [[ ! "$DB_SIZE" =~ ^[0-9]+$ ]]; then
  log "ERROR: Could not determine production database size"
  exit 1
fi

DOCKER_ROOT="$(docker info --format '{{.DockerRootDir}}')"
REQUIRED_BYTES=$((DB_SIZE * 3 + 1073741824))
for path in "$BACKUP_DIR" "$DOCKER_ROOT"; do
  AVAILABLE_BYTES="$(df -Pk "$path" | awk 'NR == 2 { printf "%.0f", $4 * 1024 }')"
  if [[ ! "$AVAILABLE_BYTES" =~ ^[0-9]+$ || "$AVAILABLE_BYTES" -lt "$REQUIRED_BYTES" ]]; then
    log "ERROR: Insufficient free space on the filesystem containing $path"
    log "Required safety margin: $REQUIRED_BYTES bytes; available: ${AVAILABLE_BYTES:-unknown} bytes"
    exit 1
  fi
done
log "Capacity check passed for dump and restore rehearsal (database size: $DB_SIZE bytes)"

log "Creating a transactionally consistent custom-format dump"
if ! docker exec "$DB_CONTAINER" sh -eu -c \
  'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-acl' \
  > "$TEMP_FILE"; then
  log "ERROR: pg_dump failed"
  exit 1
fi

if [[ ! -s "$TEMP_FILE" ]]; then
  log "ERROR: pg_dump produced an empty file"
  exit 1
fi

log "Checking that PostgreSQL can read the archive"
docker exec -i "$DB_CONTAINER" pg_restore --list < "$TEMP_FILE" >/dev/null

log "Restoring into a network-isolated, resource-limited PostgreSQL container"
RESTORE_CONTAINER="schlemmbot-restore-check-$RUN_ID"
docker run --rm -d \
  --name "$RESTORE_CONTAINER" \
  --network none \
  --cpus 0.5 \
  --memory 512m \
  --pids-limit 256 \
  -e POSTGRES_PASSWORD=restore-check-only \
  -e POSTGRES_DB=restore_check \
  "$DB_IMAGE" >/dev/null

READY=false
for _ in {1..60}; do
  if docker exec "$RESTORE_CONTAINER" \
    psql -U postgres -d restore_check -tAc 'SELECT 1' >/dev/null 2>&1; then
    READY=true
    break
  fi
  sleep 1
done

if [[ "$READY" != "true" ]]; then
  log "ERROR: Temporary restore database did not become ready"
  exit 1
fi

docker exec -i "$RESTORE_CONTAINER" pg_restore \
  --exit-on-error \
  --no-owner \
  --no-acl \
  -U postgres \
  -d restore_check \
  < "$TEMP_FILE"

SCHEMA_OK="$(docker exec "$RESTORE_CONTAINER" psql -U postgres -d restore_check -tAc \
  "SELECT to_regclass('public.\"user\"') IS NOT NULL AND to_regclass('public.recipe') IS NOT NULL")"
if [[ "$SCHEMA_OK" != "t" ]]; then
  log "ERROR: Restored database is missing required application tables"
  exit 1
fi

docker rm -f "$RESTORE_CONTAINER" >/dev/null
RESTORE_CONTAINER=""

if [[ -e "$BACKUP_FILE" || -e "$CHECKSUM_FILE" ]]; then
  log "ERROR: Refusing to overwrite an existing backup"
  exit 1
fi
mv "$TEMP_FILE" "$BACKUP_FILE"
TEMP_FILE=""
CHECKSUM="$(sha256sum "$BACKUP_FILE" | cut -d ' ' -f 1)"
printf '%s  %s\n' "$CHECKSUM" "$(basename "$BACKUP_FILE")" > "$CHECKSUM_FILE"

if [[ -n "$EXPORT_DIR" ]]; then
  mkdir -p "$EXPORT_DIR"
  chmod 700 "$EXPORT_DIR"
  cp "$BACKUP_FILE" "$CHECKSUM_FILE" "$EXPORT_DIR/"
  if [[ -n "${SUDO_UID:-}" && -n "${SUDO_GID:-}" ]]; then
    chown "$SUDO_UID:$SUDO_GID" \
      "$EXPORT_DIR" \
      "$EXPORT_DIR/$(basename "$BACKUP_FILE")" \
      "$EXPORT_DIR/$(basename "$CHECKSUM_FILE")"
  fi
  chmod 600 "$EXPORT_DIR/$(basename "$BACKUP_FILE")" "$EXPORT_DIR/$(basename "$CHECKSUM_FILE")"
fi

log "Backup and restore verification succeeded"
printf 'BACKUP_PATH=%s\n' "$BACKUP_FILE"
printf 'CHECKSUM_PATH=%s\n' "$CHECKSUM_FILE"
if [[ -n "$EXPORT_DIR" ]]; then
  printf 'SCP_PATH=%s\n' "$EXPORT_DIR/$(basename "$BACKUP_FILE")"
  printf 'SCP_CHECKSUM_PATH=%s\n' "$EXPORT_DIR/$(basename "$CHECKSUM_FILE")"
fi
printf 'SHA256=%s\n' "$CHECKSUM"
