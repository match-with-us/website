#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export MATCH_CONFIG="$PWD/deploy/development.yaml"
export MATCH_DATABASE_URL="${MATCH_TEST_DATABASE_URL:?}" MATCH_REDIS_URL="${MATCH_TEST_REDIS_URL:?}"
export MATCH_DEV_APP_ORIGIN="http://localhost:5173" MATCH_DEV_DEX_ORIGIN="http://localhost:5556"
bun web/src/server/migrate.ts
bun test tests/integration
