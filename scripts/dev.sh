#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/dev-services.sh

export MATCH_DEV_APP_PORT="${MATCH_DEV_APP_PORT:-5173}"
export MATCH_DEV_APP_ORIGIN="${MATCH_DEV_APP_ORIGIN:-http://localhost:$MATCH_DEV_APP_PORT}"
export MATCH_DEV_DEX_ORIGIN="${MATCH_DEV_DEX_ORIGIN:-http://localhost:${MATCH_DEV_DEX_PORT:-5556}}"
MATCH_DEV_APP_ORIGIN=${MATCH_DEV_APP_ORIGIN%/}
MATCH_DEV_DEX_ORIGIN=${MATCH_DEV_DEX_ORIGIN%/}
# The browser and Start must reach Dex at the same issuer URL.
export MATCH_DEV_DEX_PORT
MATCH_DEV_DEX_PORT=$(bun -e '
  const issuer = new URL(process.env.MATCH_DEV_DEX_ORIGIN);
  if (issuer.protocol !== "http:" || issuer.href !== issuer.origin + "/") {
    throw Error("MATCH_DEV_DEX_ORIGIN must be an HTTP origin, for example http://localhost:5556");
  }
  console.log(issuer.port || "80");
')

bun install --cwd web --frozen-lockfile
start_services dex
export MATCH_CONFIG="$PWD/deploy/development.yaml"
bun web/src/server/migrate.ts
echo "Open $MATCH_DEV_APP_ORIGIN. Local Dex account: learner@example.test / password"
cd web
exec bun --bun vite --host 127.0.0.1 --port "$MATCH_DEV_APP_PORT" --strictPort
