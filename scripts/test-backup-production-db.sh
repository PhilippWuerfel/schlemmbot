#!/usr/bin/env bash
set -Eeuo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_ID="$(date -u '+%Y%m%d%H%M%S')-$$"
PREFIX="schlemmbot-backup-test-$RUN_ID"
SOURCE_PROJECT="$PREFIX-source"
TARGET_PROJECT="$PREFIX-target"
ARTIFACT_DIR="$PROJECT_ROOT/.playwright-cli/backup-pg17-test"
BACKUP_DIR="$ARTIFACT_DIR/backups-$RUN_ID"
FAILED_BACKUP_DIR="$ARTIFACT_DIR/failed-$RUN_ID"
POSTGRES_ENV="$ARTIFACT_DIR/postgres-$RUN_ID.env"
COMPOSE_ENV="$ARTIFACT_DIR/compose-$RUN_ID.env"
COMPOSE_OVERRIDE="$ARTIFACT_DIR/compose-$RUN_ID.yml"
BACKUP_SCRIPT="$PROJECT_ROOT/scripts/backup-production-db.sh"
BACKUP_PATH=""
INVALID_BACKUP="$BACKUP_DIR/db_invalid_$RUN_ID.sql.gz"
EXPECTED_FAILURE_LOG="$ARTIFACT_DIR/expected-backup-failure-$RUN_ID.log"

compose() {
  local project="$1"
  shift
  docker compose \
    --project-name "$project" \
    --project-directory "$PROJECT_ROOT" \
    --env-file "$COMPOSE_ENV" \
    -f "$PROJECT_ROOT/docker-compose.yml" \
    -f "$COMPOSE_OVERRIDE" \
    "$@"
}

wait_for_final_database() {
  local container="$1" listening=""
  for _ in {1..30}; do
    listening="$(docker exec "$container" psql -U schlemmbot_test -d schlemmbot_test -tAc \
      "SELECT current_setting('listen_addresses') <> ''" 2>/dev/null || true)"
    if [[ "$listening" == "t" ]]; then
      return
    fi
    sleep 1
  done
  echo "Final PostgreSQL server did not become ready" >&2
  exit 1
}

cleanup() {
  compose "$TARGET_PROJECT" down -v --remove-orphans >/dev/null 2>&1 || true
  compose "$SOURCE_PROJECT" down -v --remove-orphans >/dev/null 2>&1 || true
  rm -f -- "$INVALID_BACKUP" "$BACKUP_PATH" "$EXPECTED_FAILURE_LOG" \
    "$POSTGRES_ENV" "$COMPOSE_ENV" "$COMPOSE_OVERRIDE"
  rmdir "$BACKUP_DIR" "$FAILED_BACKUP_DIR" "$ARTIFACT_DIR" >/dev/null 2>&1 || true
}
trap cleanup EXIT

mkdir -p "$ARTIFACT_DIR" "$BACKUP_DIR" "$FAILED_BACKUP_DIR"
cat > "$POSTGRES_ENV" <<'ENV'
POSTGRES_USER=schlemmbot_test
POSTGRES_PASSWORD=backup-test-only
POSTGRES_DB=schlemmbot_test
ENV
: > "$COMPOSE_ENV"
cat > "$COMPOSE_OVERRIDE" <<YAML
services:
  db:
    env_file: !override
      - $POSTGRES_ENV
    ports: !override
      - "127.0.0.1::5432"
YAML

compose "$SOURCE_PROJECT" up -d --wait db >/dev/null
SOURCE_PORT="$(compose "$SOURCE_PROJECT" port db 5432 | awk -F: '{print $NF}')"
if [[ -z "$SOURCE_PORT" || "$SOURCE_PORT" == "5432" ]]; then
  echo "Source did not receive a dynamic loopback port" >&2
  exit 1
fi
SOURCE_CONTAINER="$(compose "$SOURCE_PROJECT" ps -q db)"
wait_for_final_database "$SOURCE_CONTAINER"
SOURCE_MAJOR="$(docker exec "$SOURCE_CONTAINER" psql -U schlemmbot_test -d schlemmbot_test -tAc \
  "SELECT current_setting('server_version_num')::integer / 10000")"
if [[ "$SOURCE_MAJOR" != "17" ]]; then
  echo "Expected PostgreSQL 17, got major $SOURCE_MAJOR" >&2
  exit 1
fi

docker exec -i "$SOURCE_CONTAINER" psql -v ON_ERROR_STOP=1 -U schlemmbot_test -d schlemmbot_test <<'SQL' >/dev/null
CREATE TABLE "user" (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE
);
CREATE TABLE recipe (
  id text PRIMARY KEY,
  "userId" text NOT NULL REFERENCES "user"(id),
  title text NOT NULL
);
INSERT INTO "user" (id, email) VALUES ('backup-user', 'backup@example.test');
INSERT INTO recipe (id, "userId", title) VALUES ('backup-recipe', 'backup-user', 'Preserved recipe');
SQL

# Force pg_dump itself to fail after the pipeline has opened its partial file.
docker exec "$SOURCE_CONTAINER" psql -v ON_ERROR_STOP=1 -U schlemmbot_test -d postgres \
  -c 'ALTER DATABASE schlemmbot_test RENAME TO schlemmbot_test_unavailable' >/dev/null
set +e
COMPOSE_PROJECT_NAME="$SOURCE_PROJECT" \
COMPOSE_FILE="$PROJECT_ROOT/docker-compose.yml" \
COMPOSE_ENV_FILE="$COMPOSE_ENV" \
BACKUP_DIR="$FAILED_BACKUP_DIR" \
  bash "$BACKUP_SCRIPT" > "$EXPECTED_FAILURE_LOG" 2>&1
FAILURE_STATUS=$?
set -e
docker exec "$SOURCE_CONTAINER" psql -v ON_ERROR_STOP=1 -U schlemmbot_test -d postgres \
  -c 'ALTER DATABASE schlemmbot_test_unavailable RENAME TO schlemmbot_test' >/dev/null
if [[ "$FAILURE_STATUS" -eq 0 ]]; then
  echo "Expected pg_dump failure reported success" >&2
  exit 1
fi
if [[ -n "$(find "$FAILED_BACKUP_DIR" -mindepth 1 -print -quit)" ]]; then
  echo "Failed backup left a partial or completed file" >&2
  exit 1
fi

BACKUP_OUTPUT="$(
  COMPOSE_PROJECT_NAME="$SOURCE_PROJECT" \
  COMPOSE_FILE="$PROJECT_ROOT/docker-compose.yml" \
  COMPOSE_ENV_FILE="$COMPOSE_ENV" \
  BACKUP_DIR="$BACKUP_DIR" \
    bash "$BACKUP_SCRIPT"
)"
BACKUP_PATH="$(awk -F= '$1 == "BACKUP_PATH" { print substr($0, index($0, "=") + 1) }' <<< "$BACKUP_OUTPUT")"
if [[ ! -s "$BACKUP_PATH" ]]; then
  echo "Backup did not produce a completed file" >&2
  exit 1
fi
gzip -t "$BACKUP_PATH"
if [[ "$(stat -c '%a' "$BACKUP_PATH")" != "600" ]]; then
  echo "Backup file is not private" >&2
  exit 1
fi

compose "$TARGET_PROJECT" up -d --wait db >/dev/null
TARGET_PORT="$(compose "$TARGET_PROJECT" port db 5432 | awk -F: '{print $NF}')"
if [[ -z "$TARGET_PORT" || "$TARGET_PORT" == "5432" || "$TARGET_PORT" == "$SOURCE_PORT" ]]; then
  echo "Target did not receive a distinct dynamic loopback port" >&2
  exit 1
fi
TARGET_CONTAINER="$(compose "$TARGET_PROJECT" ps -q db)"
wait_for_final_database "$TARGET_CONTAINER"

# A syntactically valid gzip containing invalid SQL must fail through
# psql -v ON_ERROR_STOP=1 and must not print the success message.
printf 'SELECT * FROM table_that_does_not_exist;\n' | gzip > "$INVALID_BACKUP"
set +e
RESTORE_FAILURE_OUTPUT="$(
  printf 'yes\n' | \
    COMPOSE_PROJECT_NAME="$TARGET_PROJECT" \
    COMPOSE_FILE="$PROJECT_ROOT/docker-compose.yml" \
    COMPOSE_ENV_FILE="$COMPOSE_ENV" \
    BACKUP_DIR="$BACKUP_DIR" \
      bash "$BACKUP_SCRIPT" --restore "$(basename "$INVALID_BACKUP")" 2>&1
)"
RESTORE_FAILURE_STATUS=$?
set -e
if [[ "$RESTORE_FAILURE_STATUS" -eq 0 || "$RESTORE_FAILURE_OUTPUT" == *"Restore complete"* ]]; then
  echo "Invalid SQL restore did not fail cleanly" >&2
  exit 1
fi

printf 'yes\n' | \
  COMPOSE_PROJECT_NAME="$TARGET_PROJECT" \
  COMPOSE_FILE="$PROJECT_ROOT/docker-compose.yml" \
  COMPOSE_ENV_FILE="$COMPOSE_ENV" \
  BACKUP_DIR="$BACKUP_DIR" \
    bash "$BACKUP_SCRIPT" --restore "$BACKUP_PATH" >/dev/null

RESTORED="$(docker exec "$TARGET_CONTAINER" psql -U schlemmbot_test -d schlemmbot_test -tAc \
  'SELECT u.email || chr(58) || r.title FROM "user" u JOIN recipe r ON r."userId" = u.id')"
if [[ "$RESTORED" != "backup@example.test:Preserved recipe" ]]; then
  echo "Restored fixture data did not match" >&2
  exit 1
fi

cleanup
trap - EXIT
if [[ -n "$(docker ps -a --filter "name=$PREFIX" --format '{{.Names}}')" ]]; then
  echo "Owned test containers remain" >&2
  exit 1
fi
if [[ -n "$(docker volume ls --filter "name=$PREFIX" --format '{{.Name}}')" ]]; then
  echo "Owned test volumes remain" >&2
  exit 1
fi

printf 'Backup integration passed on PostgreSQL 17 (ports %s -> %s)\n' "$SOURCE_PORT" "$TARGET_PORT"
