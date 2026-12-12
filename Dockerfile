# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM oven/bun:1.4.5 AS bun
FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS tooling
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /src/web
COPY web/package.json web/bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile
FROM tooling AS frontend
COPY web/ ./

FROM frontend AS build
RUN sha256sum src/routeTree.gen.ts > /src/routes.sha256 \
    && bun run build && test -s dist/server/server.js \
    && sha256sum --check /src/routes.sha256
FROM --platform=$BUILDPLATFORM bun AS production-deps
WORKDIR /src/web
COPY web/package.json web/bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --production --frozen-lockfile

FROM mcr.microsoft.com/playwright:v1.64.1-noble AS browser
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /e2e
COPY tests/e2e/package.json tests/e2e/bun.lock ./
RUN bun install --frozen-lockfile
COPY tests/e2e/*.ts ./
RUN --mount=from=tooling,source=/src/web/node_modules,target=/tooling/node_modules \
    /tooling/node_modules/.bin/tsc --noEmit --strict --skipLibCheck --target es2022 \
    --module preserve --typeRoots /tooling/node_modules/@types --types node *.ts
CMD ["./node_modules/.bin/playwright", "test"]

FROM oven/bun:1.4.5-slim
LABEL org.opencontainers.image.source="https://github.com/match-with-us/website"
WORKDIR /app
ENV NODE_ENV=production MATCH_CONFIG=/etc/matchwithus/config.yaml
COPY --from=production-deps /src/web/node_modules ./node_modules
COPY --from=build /src/web/dist ./dist
COPY web/package.json web/server.ts ./
COPY web/src/server ./src/server
COPY web/migrations ./migrations
USER bun
EXPOSE 8080
ENTRYPOINT ["bun"]
CMD ["server.ts"]
