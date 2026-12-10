#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
project="matchwithus-e2e-$(date +%s)-$$"
compose=(docker compose --project-name "$project" --file compose.e2e.yaml)
output="${MATCH_E2E_ARTIFACTS:-artifacts/e2e/$project}"
mkdir -p "$output"
cleanup() {
  status=$?
  trap - EXIT
  "${compose[@]}" logs --no-color >"$output/compose.log" 2>&1 || true
  if "${compose[@]}" ps -aq browser | read -r _; then
    "${compose[@]}" cp browser:/artifacts/. "$output/" || true
  fi
  "${compose[@]}" down --volumes --remove-orphans --rmi local >/dev/null 2>&1 || true
  docker image rm "$project-app:local" >/dev/null 2>&1 || true
  echo "Browser artifacts: $output"
  exit "$status"
}
trap cleanup EXIT
"${compose[@]}" build app browser
"${compose[@]}" up -d --no-build app
"${compose[@]}" up --no-build --no-deps --exit-code-from browser browser
