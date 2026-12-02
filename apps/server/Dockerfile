# EasyPOS API (Bun + Hono + Prisma). Build context: repository root.
FROM oven/bun:1.3.5 AS base
WORKDIR /app

FROM base AS build
COPY . .
# apps/easypos (Expo) is excluded via .dockerignore; install only what the API needs.
RUN bun install --filter server --filter @easypos/db
# prisma.config.ts resolves DATABASE_URL eagerly; generation doesn't connect.
RUN cd packages/db && DATABASE_URL=postgresql://build:build@localhost:5432/build bunx --bun prisma generate

FROM base AS runner
ENV NODE_ENV=production \
    PORT=8889
COPY --from=build /app /app
COPY apps/server/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
USER bun
EXPOSE 8889
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD bun -e "fetch('http://127.0.0.1:'+(process.env.PORT||8889)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]
