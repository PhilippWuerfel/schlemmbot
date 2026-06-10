#!/bin/bash
set -euo pipefail

DEPLOY_DIR="/opt/apps/schlemmbot"
COMPOSE_FILE="docker-compose.prod.yml"
COMPOSE_ENV_FILE=".envs/.compose.prod"
APP_SERVICE="app"
LOG_FILE="/tmp/post-deploy-schlemmbot.log"

log() {
    local message="$(date '+%Y-%m-%d %H:%M:%S') [POST-DEPLOY] $*"
    echo "$message"
    echo "$message" >> "$LOG_FILE"
}

if [ $# -ne 1 ]; then
    log "ERROR: Usage: $0 <tag_name>"
    exit 1
fi

TAG_NAME="$1"

cd "$DEPLOY_DIR" || {
    log "ERROR: Failed to change to deployment directory: $DEPLOY_DIR"
    exit 1
}

set -a
# shellcheck disable=SC1090
source "$COMPOSE_ENV_FILE"
set +a

log "Starting post-deploy for tag: $TAG_NAME"

log "Running database migrations..."
if ! docker compose --env-file "$COMPOSE_ENV_FILE" -f "$COMPOSE_FILE" \
        exec -T "$APP_SERVICE" bunx prisma-next migrate; then
    log "ERROR: Prisma Next migrations failed"
    exit 1
fi
log "Migrations complete"

log "Seeding ingredients..."
if ! docker compose --env-file "$COMPOSE_ENV_FILE" -f "$COMPOSE_FILE" \
        exec -T "$APP_SERVICE" bun run db:seed:ingredients; then
    log "ERROR: Ingredient seed failed"
    exit 1
fi
log "Ingredients seeded"

log "Verifying https://${APP_DOMAIN}/healthz ..."
if curl -fsS "https://${APP_DOMAIN}/healthz" >/dev/null; then
    log "Readiness check passed"
else
    log "ERROR: https://${APP_DOMAIN}/healthz not responding (Traefik routing or DB?)"
    exit 1
fi

log "Pruning dangling images..."
docker image prune -f

log "Final container status:"
docker compose --env-file "$COMPOSE_ENV_FILE" -f "$COMPOSE_FILE" ps

log "Post-deploy completed for tag: $TAG_NAME"
exit 0
