#!/bin/sh
set -e

echo "[entrypoint] Applying database migrations…"
(cd /app/packages/db && bunx --bun prisma migrate deploy)

echo "[entrypoint] Seeding root user (idempotent)…"
(cd /app/apps/server && bun run src/seed.ts)

echo "[entrypoint] Starting API…"
cd /app/apps/server
exec bun run src/index.ts
