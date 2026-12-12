#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mode=${1:-production}
project="matchwithus-e2e-$(date +%s)-$$"
base=(docker compose -p "$project" -f compose.e2e.yaml)
tunnel=("${base[@]}" -f compose.tunnel.yaml)
reports="${MATCH_E2E_ARTIFACTS:-artifacts/e2e/$project}"
case "$mode" in
  production) compose=("${base[@]}"); targets=(app browser) ;;
  tunnel|all) compose=("${tunnel[@]}"); targets=(migrate vite browser) ;;
  *) echo "Usage: $0 [production|tunnel|all]" >&2; exit 2 ;;
esac

collect() {
  mkdir -p "$output"
  "${compose[@]}" logs --no-color >"$output/compose.log" 2>&1 || true
  if [[ -n $("${compose[@]}" ps -aq browser) ]]; then
    "${compose[@]}" cp browser:/artifacts/. "$output/" || true
  fi
  echo "Browser artifacts: $output"
}

cleanup() {
  status=$?
  trap - EXIT
  if [[ -n ${output:-} ]]; then collect || true; fi
  "${tunnel[@]}" down --volumes --remove-orphans --rmi local >/dev/null 2>&1 || true
  docker image rm "$project-app:local" >/dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT

# app and migrate use the same project image. Reuse images across runs, never volumes.
"${compose[@]}" build "${targets[@]}"
run_suite() {
  output="$reports"
  if [[ $mode == all ]]; then output+="/$1"; fi
  if [[ $1 == production ]]; then
    compose=("${base[@]}")
    "${compose[@]}" up -d --no-build app
  else
    compose=("${tunnel[@]}")
    "${compose[@]}" up -d --no-build --wait --wait-timeout 120 vite
  fi
  "${compose[@]}" up --no-build --no-deps --exit-code-from browser browser
}
if [[ $mode == all ]]; then
  run_suite production
  collect
  "${compose[@]}" down --volumes --remove-orphans
  run_suite tunnel
else
  run_suite "$mode"
fi
