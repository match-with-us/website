# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM oven/bun:1.4.5-slim AS tooling
WORKDIR /src/web
COPY web/package.json web/bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile
FROM tooling AS frontend
COPY web/ ./

FROM frontend AS build
RUN sha256sum src/routeTree.gen.ts > /src/routes.sha256 \
    && bun run build && test -s dist/server/server.js \
    && sha256sum --check /src/routes.sha256
RUN bun build --target=bun --root=. --outdir=/src/runtime --splitting \
    --entry-naming='[dir]/[name].ts' server.ts src/server/migrate.ts src/server/moderate.ts

FROM oven/bun:1.4.5-slim
LABEL org.opencontainers.image.source="https://github.com/match-with-us/website"
WORKDIR /app
ENV NODE_ENV=production MATCH_CONFIG=/etc/matchwithus/config.yaml
COPY --from=build /src/runtime ./
COPY --from=build /src/web/dist ./dist
COPY web/package.json ./
COPY web/migrations ./migrations
USER bun
EXPOSE 8080
ENTRYPOINT ["bun"]
CMD ["server.ts"]
