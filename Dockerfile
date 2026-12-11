# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM oven/bun:1.4.5 AS bun

FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS web-deps
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /src/web
COPY web/package.json web/bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile

FROM web-deps AS frontend
COPY web/ ./
COPY internal/server/templates /src/internal/server/templates
RUN bun run build && test -s dist/client/views.json

FROM --platform=$BUILDPLATFORM golang:1.27.5-bookworm AS go-deps
WORKDIR /src
COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download

FROM go-deps AS backend
COPY cmd ./cmd
COPY internal ./internal
COPY --from=frontend /src/web/dist/client/ ./internal/web/dist/
ARG TARGETOS
ARG TARGETARCH
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -tags timetzdata -trimpath -ldflags="-s -w" -o /out/matchwithus ./cmd/matchwithus

FROM scratch AS binary
COPY --from=backend /out/matchwithus /matchwithus

FROM scratch AS runtime
LABEL org.opencontainers.image.source="https://github.com/match-with-us/website"
COPY --from=backend /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=binary /matchwithus /usr/local/bin/matchwithus
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/matchwithus"]
CMD ["--config", "/etc/matchwithus/config.yaml", "serve"]
