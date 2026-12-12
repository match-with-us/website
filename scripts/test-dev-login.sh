#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
project="matchwithus-tunnel-$(date +%s)-$$"
compose=(docker compose -p "$project" -f compose.e2e.yaml -f compose.tunnel.yaml)
output="${MATCH_E2E_ARTIFACTS:-artifacts/e2e/$project}"
mkdir -p "$output"
cleanup() {
  status=$?
  trap - EXIT
  if [[ -n $("${compose[@]}" ps -a -q browser) ]]; then
    "${compose[@]}" cp browser:/artifacts/. "$output/" || true
  fi
  "${compose[@]}" down --volumes --remove-orphans --rmi local >/dev/null 2>&1 || true
  docker image rm "$project-app:local" >/dev/null 2>&1 || true
  echo "Development browser artifacts: $output"
  exit "$status"
}
trap cleanup EXIT
"${compose[@]}" build migrate vite browser
"${compose[@]}" up -d --no-build --wait --wait-timeout 120 vite
"${compose[@]}" up --no-build --no-deps --exit-code-from browser browser
