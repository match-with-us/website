#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export MATCH_DEV_APP_ORIGIN="${MATCH_DEV_APP_ORIGIN:-http://localhost:5173}"
export MATCH_DEV_DEX_ORIGIN="${MATCH_DEV_DEX_ORIGIN:-http://localhost:5556}"
MATCH_DEV_APP_ORIGIN=${MATCH_DEV_APP_ORIGIN%/}
MATCH_DEV_DEX_ORIGIN=${MATCH_DEV_DEX_ORIGIN%/}
# The browser and the Go process must reach Dex at the same issuer URL.
export MATCH_DEV_DEX_PORT
MATCH_DEV_DEX_PORT=$(bun -e '
  const issuer = new URL(process.env.MATCH_DEV_DEX_ORIGIN);
  if (issuer.protocol !== "http:" || issuer.href !== issuer.origin + "/") {
    throw Error("MATCH_DEV_DEX_ORIGIN must be an HTTP origin, for example http://localhost:5556");
  }
  console.log(issuer.port || "80");
')
state=$(realpath -m "${MATCH_DEV_DIR:-$PWD/.local}")
mkdir -p "$state/socket"
chmod 700 "$state/socket"
# Serialize development launches, so cleanup can stop exactly the processes it owns.
exec 9>"$state/dev.lock"
flock -n 9 || { echo "A local development instance is already running" >&2; exit 1; }
pg_started=false
children=()
cleanup() {
  trap - EXIT INT TERM
  for pid in "${children[@]}"; do kill "$pid" 2>/dev/null || true; done
  if "$pg_started"; then pg_ctl -w -D "$state/postgres" -m fast stop >/dev/null; fi
  wait || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM

export MWU_DOCUMENT_DIR="$state/documents"
(cd web && bun install --frozen-lockfile && bun scripts/documents.tsx "$MWU_DOCUMENT_DIR")
go build -o "$state/matchwithus" ./cmd/matchwithus
docker compose -f compose.dev.yaml up -d dex
if [[ -z "${MATCH_DATABASE_URL:-}" ]]; then
  if [[ ! -f "$state/postgres/PG_VERSION" ]]; then
    initdb --auth=trust --username=matchwithus --encoding=UTF8 --locale=C -D "$state/postgres" >/dev/null
  fi
  # Private socket avoids changing or connecting to a system PostgreSQL cluster.
  pg_ctl -D "$state/postgres" -l "$state/postgres.log" \
    -o "-c listen_addresses='' -k '$state/socket'" -w start
  pg_started=true
  export MATCH_DATABASE_URL="postgresql://matchwithus@/postgres?host=$state/socket"
fi
if [[ -z "${MATCH_REDIS_URL:-}" ]]; then
  valkey-server --port 0 --unixsocket "$state/socket/kv.sock" --unixsocketperm 700 \
    --dir "$state" --dbfilename dev.rdb >"$state/valkey.log" 2>&1 &
  children+=("$!")
  for _ in {1..100}; do
    if valkey-cli -s "$state/socket/kv.sock" ping 2>/dev/null | grep -q PONG; then break; fi
    sleep 0.1
  done
  export MATCH_REDIS_URL="unix://$state/socket/kv.sock"
fi
"$state/matchwithus" --config deploy/development.yaml db migrate
"$state/matchwithus" --config deploy/development.yaml serve &
children+=("$!")
( cd web && exec ./node_modules/.bin/vite --host 127.0.0.1 --port 5173 --strictPort ) &
children+=("$!")
echo "Open $MATCH_DEV_APP_ORIGIN. Local Dex account: learner@example.test / password"
wait -n "${children[@]}"
