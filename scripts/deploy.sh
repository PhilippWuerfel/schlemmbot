#!/bin/bash
set -euo pipefail

DEPLOY_DIR="/opt/apps/schlemmbot"
COMPOSE_FILE="docker-compose.prod.yml"
MAX_HEALTH_CHECKS=18
HEALTH_CHECK_INTERVAL=10
LOG_FILE="/tmp/deploy-schlemmbot.log"

log() {
    local message="$(date '+%Y-%m-%d %H:%M:%S') [DEPLOY] $*"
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

log "Starting deployment for tag: $TAG_NAME"
START_TIME=$(date +%s)

log "Stopping current services..."
if ! timeout 60 docker compose -f "$COMPOSE_FILE" down --timeout 30; then
    log "WARN: Graceful shutdown failed, forcing stop..."
    docker compose -f "$COMPOSE_FILE" kill || true
    docker compose -f "$COMPOSE_FILE" down || true
fi

# Base images are floating tags (not digest-pinned), so pull fresh layers each
# deploy to pick up security patches. Best-effort: fall back to cache on failure.
log "Refreshing images (latest base layers + db)..."
docker compose --env-file .envs/.compose.prod -f "$COMPOSE_FILE" build --pull \
    || log "WARN: base image pull failed; using cached layers"
docker compose --env-file .envs/.compose.prod -f "$COMPOSE_FILE" pull --ignore-buildable \
    || log "WARN: db image pull failed; using cached image"

log "Building and starting services..."
if ! docker compose --env-file .envs/.compose.prod -f "$COMPOSE_FILE" up -d --build --remove-orphans; then
    log "ERROR: Failed to start services"
    exit 1
fi

log "Waiting for services to initialize..."
sleep 10

log "Performing health checks..."
HEALTH_OK=false

for i in $(seq 1 $MAX_HEALTH_CHECKS); do
    UNHEALTHY=$(docker compose -f "$COMPOSE_FILE" ps --format json 2>/dev/null \
        | grep -c '"unhealthy"' || true)
    RUNNING=$(docker compose -f "$COMPOSE_FILE" ps --status running -q 2>/dev/null \
        | wc -l)

    if [ "$UNHEALTHY" -eq 0 ] && [ "$RUNNING" -gt 0 ]; then
        log "Health check passed on attempt $i ($RUNNING container(s) running)"
        HEALTH_OK=true
        break
    fi

    log "Health check attempt $i/$MAX_HEALTH_CHECKS: waiting..."
    sleep $HEALTH_CHECK_INTERVAL
done

if [ "$HEALTH_OK" = "false" ]; then
    log "ERROR: Health checks failed after $MAX_HEALTH_CHECKS attempts"
    log "Container status:"
    docker compose -f "$COMPOSE_FILE" ps || true
    log "Recent logs:"
    docker compose -f "$COMPOSE_FILE" logs --tail=20 || true
    exit 1
fi

END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

log "Deployment completed successfully in ${DURATION}s"
docker compose -f "$COMPOSE_FILE" ps

exit 0
