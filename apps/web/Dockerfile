# EasyPOS marketing site (Next.js standalone). Build context: repository root.
FROM node:22-slim AS build
COPY --from=oven/bun:1.3.5 /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY . .
RUN bun install --filter web

# Public env vars are inlined into the client bundle at build time.
ARG NEXT_PUBLIC_SERVER_URL=https://api.easypos.co.zw
ARG NEXT_PUBLIC_EXPO_PRODUCTION_BUILD_URL=
ENV NEXT_PUBLIC_SERVER_URL=$NEXT_PUBLIC_SERVER_URL \
    NEXT_PUBLIC_EXPO_PRODUCTION_BUILD_URL=$NEXT_PUBLIC_EXPO_PRODUCTION_BUILD_URL \
    NEXT_TELEMETRY_DISABLED=1
RUN cd apps/web && npx next build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=8888 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public
USER node
EXPOSE 8888
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:8888/ >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]
