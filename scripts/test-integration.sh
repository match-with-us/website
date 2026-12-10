#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Socket-only temporary services allow parallel runs without touching developer data.
state=$(mktemp -d "${TMPDIR:-/tmp}/matchwithus-test.XXXXXX")
pg_started=false
kv_pid=""
cleanup() {
  if [[ -n "$kv_pid" ]]; then kill "$kv_pid" 2>/dev/null || true; wait "$kv_pid" || true; fi
  if "$pg_started"; then pg_ctl -D "$state/pg" -m fast -w stop >/dev/null; fi
  rm -rf -- "$state"
}
trap cleanup EXIT
initdb --auth=trust --username=matchwithus --encoding=UTF8 --locale=C -D "$state/pg" >/dev/null
pg_ctl -D "$state/pg" -l "$state/postgres.log" -o "-c listen_addresses='' -k '$state'" -w start
pg_started=true
valkey-server --port 0 --unixsocket "$state/valkey.sock" --unixsocketperm 700 \
  --save '' --appendonly no --dir "$state" >"$state/valkey.log" 2>&1 &
kv_pid=$!
for _ in {1..100}; do [[ -S "$state/valkey.sock" ]] && break; sleep 0.1; done
export MATCH_TEST_DATABASE_URL="postgresql://matchwithus@/postgres?host=$state"
export MATCH_TEST_REDIS_URL="unix://$state/valkey.sock"
go test -count=1 ./...
if [[ $# -gt 0 ]]; then
  bash scripts/smoke-binary.sh "$1"
fi
