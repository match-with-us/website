#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/dev-services.sh

# Override any development project and URLs. Empty host ports let Docker choose free ports.
compose+=(-p "matchwithus-test-$(date +%s)-$$")
unset MATCH_DATABASE_URL MATCH_REDIS_URL
export MATCH_DEV_DB_PORT="" MATCH_DEV_KV_PORT=""
trap '"${compose[@]}" down --volumes' EXIT
start_services
export MATCH_TEST_DATABASE_URL="$MATCH_DATABASE_URL" MATCH_TEST_REDIS_URL="$MATCH_REDIS_URL"
bash scripts/integration.sh
