# Shared by the development launcher and the isolated integration test runner.
compose=(docker compose -f compose.dev.yaml)

start_services() {
  local services=("$@") address
  if [[ -z ${MATCH_DATABASE_URL:-} ]]; then services+=(db); fi
  if [[ -z ${MATCH_REDIS_URL:-} ]]; then services+=(kv); fi
  "${compose[@]}" up -d --wait "${services[@]}"

  if [[ -z ${MATCH_DATABASE_URL:-} ]]; then
    address=$("${compose[@]}" port db 5432)
    export MATCH_DATABASE_URL="postgres://matchwithus:dev-only@$address/matchwithus?sslmode=disable"
  fi
  if [[ -z ${MATCH_REDIS_URL:-} ]]; then
    address=$("${compose[@]}" port kv 6379)
    export MATCH_REDIS_URL="redis://:dev-only@$address/0"
  fi
}
