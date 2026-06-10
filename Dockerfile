FROM oven/bun:1-alpine AS builder

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run contract:emit
RUN bun run build

FROM oven/bun:1-alpine

WORKDIR /app

ENV PORT=3000
ENV HOST=0.0.0.0

COPY --from=builder /app/build ./build
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/migrations ./migrations
COPY --from=builder /app/src/prisma ./src/prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/tools/bls-ingest/out/ingredients.json ./tools/bls-ingest/out/ingredients.json

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/healthz || exit 1

CMD ["bun", "./build/index.js"]
