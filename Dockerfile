FROM oven/bun:1-alpine AS builder

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

# Build-time placeholders only. SvelteKit's SSR build evaluates the module-level
# betterAuth() instance (throws on an unset/default secret) and the mailer (throws
# without SMTP_HOST under NODE_ENV=production). These are NOT baked into the build
# output (both are read from process.env at runtime).
ENV BETTER_AUTH_SECRET=build-time-placeholder-not-used-at-runtime
ENV BETTER_AUTH_URL=http://localhost:3000
ENV SMTP_HOST=build-time-placeholder.invalid

RUN bun run contract:emit
RUN bun run build

# App image: just the built server + deps. The DB contract is bundled into build/
# (static contract.json import), so no migration/contract files are needed here.
FROM oven/bun:1-alpine AS runtime

WORKDIR /app

ENV PORT=3000
ENV HOST=0.0.0.0
# Scan images are capped at 2 MiB; allow multipart framing while rejecting larger bodies.
ENV BODY_SIZE_LIMIT=3M
# No anonymous CLI telemetry, and no ~/.config write under the non-root user.
ENV PRISMA_DISABLE_TELEMETRY=1

COPY --from=builder /app/build ./build
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

# Run unprivileged (bun user ships in the base image; PORT 3000 is unprivileged).
USER bun

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1

CMD ["bun", "./build/index.js"]

# Migrate image: runtime + the Prisma CLI inputs (config, contract source and
# artefacts, migration history incl. snapshots). Used by the compose `migrate` one-shot.
FROM runtime AS migrate
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/migrations ./migrations
COPY --from=builder /app/src/prisma ./src/prisma

# Seed image: runtime + the seed script and its source deps. Used by the compose
# `seed` one-shot. Seeding is raw SQL, so it needs neither build/ extras nor the
# ORM contract.
FROM runtime AS seed
COPY --from=builder /app/scripts/seed-ingredients.mjs ./scripts/seed-ingredients.mjs
COPY --from=builder /app/src/lib/server/raw-db.ts ./src/lib/server/raw-db.ts
COPY --from=builder /app/src/lib/server/models/ingredient.ts ./src/lib/server/models/ingredient.ts
COPY --from=builder /app/tools/ingredients-ingest/out/ingredients.json ./tools/ingredients-ingest/out/ingredients.json
