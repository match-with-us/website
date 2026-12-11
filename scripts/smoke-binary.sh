#!/usr/bin/env bash
# Exercise the shipped service command and embedded assets with a disposable DB.
set -euo pipefail
binary=${1:?provide the built matchwithus executable}
: "${MATCH_TEST_DATABASE_URL:?set a disposable PostgreSQL URL}"
: "${MATCH_TEST_REDIS_URL:?set a disposable Redis or Valkey URL}"
work=$(mktemp -d)
pid=""
cleanup() {
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" || true; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
cat >"$work/config.yaml" <<'CONFIG'
listen: "127.0.0.1:18080"
public_url: "https://matchwith.us"
database_url: "${MATCH_TEST_DATABASE_URL}"
redis_url: "${MATCH_TEST_REDIS_URL}"
schools: []
CONFIG
"$binary" --config "$work/config.yaml" db migrate
"$binary" --config "$work/config.yaml" serve >"$work/service.log" 2>&1 &
pid=$!
if ! curl --silent --show-error --fail --retry 20 --retry-connrefused --retry-delay 1 http://127.0.0.1:18080/healthz >/dev/null; then
  cat "$work/service.log"
  exit 1
fi
curl --fail --silent http://127.0.0.1:18080/competition >"$work/page.html"
grep -iq '<main' "$work/page.html"
grep -iq '<h1' "$work/page.html"
grep -iq '</html>' "$work/page.html"
status=$(curl --silent --output "$work/missing.html" --write-out '%{http_code}' http://127.0.0.1:18080/not-an-application-route)
[[ "$status" == 404 ]]
grep -q '404' "$work/missing.html"
"$binary" --version
