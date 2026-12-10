#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
output=${1:-bin/matchwithus}
(cd web && bun install --frozen-lockfile && bun run build)
test -s web/dist/client/_shell.html
# Replace only generated frontend output. Preserve the Go-only build marker.
mkdir -p internal/web/dist "$(dirname "$output")"
find internal/web/dist -mindepth 1 -maxdepth 1 ! -name .gitkeep -exec rm -rf -- {} +
cp -a web/dist/client/. internal/web/dist/
CGO_ENABLED=0 go build -tags timetzdata -trimpath -ldflags="-s -w" -o "$output" ./cmd/matchwithus
