#!/bin/bash
set -euo pipefail

DEPLOY_DIR="/opt/apps/schlemmbot"
COMPOSE_FILE="docker-compose.prod.yml"

log() {
    echo "$(date '+%Y-%m-%d %H:%M:%S') [PRE-DEPLOY] $*"
}

if [ $# -ne 1 ]; then
    log "ERROR: Usage: $0 <tag_name>"
    exit 1
fi

TAG_NAME="$1"

if [[ ! "$TAG_NAME" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9]+)?$ ]]; then
    log "ERROR: Invalid tag format: $TAG_NAME. Expected: v1.0.0 or v1.0.0-suffix"
    exit 1
fi

log "Starting pre-deploy for tag: $TAG_NAME"

if [ ! -d "$DEPLOY_DIR" ]; then
    log "ERROR: Deployment directory not found: $DEPLOY_DIR"
    exit 1
fi

cd "$DEPLOY_DIR"

if [ ! -d ".git" ]; then
    log "ERROR: Not a git repository: $DEPLOY_DIR"
    exit 1
fi

CURRENT_COMMIT=$(git rev-parse HEAD 2>/dev/null || echo "unknown")
log "Current commit: $CURRENT_COMMIT"

log "Fetching latest changes..."
if ! git fetch --tags origin; then
    log "ERROR: Failed to fetch from git repository"
    exit 1
fi

if ! git rev-parse "$TAG_NAME" >/dev/null 2>&1; then
    log "ERROR: Tag $TAG_NAME does not exist in repository"
    exit 1
fi

log "Checking out tag: $TAG_NAME"
if ! git checkout "$TAG_NAME"; then
    log "ERROR: Failed to checkout tag: $TAG_NAME"
    exit 1
fi

log "Validating deployment files..."

if [ ! -f "$COMPOSE_FILE" ]; then
    log "ERROR: Docker compose file not found: $COMPOSE_FILE"
    exit 1
fi

if [ ! -f "Dockerfile" ]; then
    log "ERROR: Dockerfile not found"
    exit 1
fi

for env_file in .envs/.compose.prod .envs/.app.prod .envs/.postgres.prod; do
    if [ ! -f "$env_file" ]; then
        log "ERROR: Required env file not found: $env_file"
        log "Ship it from local with: scp -P <PORT> $env_file infra@<VPS>:/tmp/ then move into place"
        exit 1
    fi
done

log "Pre-deploy completed successfully for tag: $TAG_NAME"
exit 0
