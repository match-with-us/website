# Development

Run commands from the repository root on Linux. Use Bun 1.4.5, Bash and Docker with the Compose plugin and BuildKit. Bun runs TanStack Start, Vite, TypeScript and Biome on the host. [Font regeneration](fonts.md#regeneration) also uses Python.

Development and production share the [Start routes](../../web/src/routes/), including the [v1 API handler](../../web/src/routes/api.v1.$.ts). The [Start plugin](../../web/vite.config.ts) uses Vite for hot reload, route generation and bundling. In production, [Bun](../../web/server.ts) serves client assets and sends application requests to the compiled Start handler.

## First run

The [launcher](../../scripts/dev.sh) starts PostgreSQL 18, Valkey 9 and Dex in [Compose](../../compose.dev.yaml). Setting `MATCH_DATABASE_URL` or `MATCH_REDIS_URL` skips the corresponding container. **The launcher migrates the selected database automatically.** Use development services only. If you used the v0.3.0 launcher, [import the old database](#import-a-previous-local-database) first.

```sh
bun run dev
```

The launcher installs locked web dependencies, waits for services and starts Vite on `127.0.0.1:5173` for pages and API requests. The `listen` field in [development.yaml](../../deploy/development.yaml) applies to the compiled server.

1. Visit [localhost:5173](http://localhost:5173) and open the competition directory. A new database contains the bilingual tag dictionary and no competitions.
2. Open [the dashboard](http://localhost:5173/dashboard) and continue with Example University. The [Dex fixtures](../../deploy/dex.yaml) provide `learner@example.test` and `editor@example.test`. Both use `password`.
3. Choose a unique username of 3–32 lowercase letters, digits or underscores and a display name. [Publish a test competition](../specs/interface.md#competition-details-and-editing).
4. Sign in to the other account in a separate browser profile and follow the competition. Check **Following** and the dashboard, then check **My publications** as the author. Both accounts have the same permissions.

Ctrl-C stops Vite. The containers stay available for the next run. To stop them, run `docker compose -f compose.dev.yaml down`. The project's `postgres` and `valkey` named volumes survive this command. Adding `--volumes` deletes those data volumes.

## Test an AI connection

Use a local MCP client with Streamable HTTP and OAuth against the origin configured by `MATCH_DEV_APP_ORIGIN`, normally `http://localhost:5173/mcp`. Choose dynamic client registration. The public production endpoint and cloud clients are separate from this test. Use fictional announcements and the Dex accounts above.

The [OAuth routes](../../web/src/server/oauth.ts) advertise authorization code with S256 PKCE. The client uses the scope `competitions:create` and resource `<public_url>/mcp`. Dynamic registration accepts HTTPS or a loopback callback. The browser approves a ten-minute request and the client exchanges its two-minute code. Access lasts 15 minutes. A rotating refresh token lasts 30 days from last use. Clients must replace their old refresh token. Reuse invalidates the grant. Unused registrations expire after an hour. Connected registrations expire after 90 days of inactivity.

The [MCP handler](../../web/src/server/mcp.ts) offers two tools.

| Tool | Contract |
| --- | --- |
| `get_competition_requirements` | Empty arguments. Returns current standard tag keys and import guidance. |
| `create_unpublished_competitions` | Send a UUID `retryKey` and an array of 1–10 `competitions`. Each result includes its zero-based `index`, `editUrl`, `missing` fields and `hasReviewNotes`. The owner must review and publish each entry. |

An example of the write tool's arguments follows.

```json
{
  "retryKey": "acde2135-b231-4c96-ae78-e6512877ef47",
  "competitions": [
    {
      "title": "Example Cup · Qualifier",
      "registrationEnd": { "at": "2027-06-30T18:00:00+08:00" },
      "hashtags": ["ExampleCup2027"],
      "review": "Confirm the competition dates with the organizer."
    },
    { "title": "Example Cup · Final", "hashtags": ["ExampleCup2027"] }
  ]
}
```

Do not include author, publication or manual status fields in tool arguments. A malformed entry rejects the batch. Preserve the key and payload across retries. Reusing a key with different content or after deleting an item returns a conflict. The server accepts ten write calls per account per minute. The [integration tests](../../tests/integration/mcp.test.ts) use real OAuth grants and isolated storage. The [browser test](../../tests/e2e/import.spec.ts) covers consent, review and revocation without a live AI provider.

## Local state and SSH

| Setting | Default | Use |
| --- | --- | --- |
| `COMPOSE_PROJECT_NAME` | `matchwithus-dev` | Namespace for containers, networks and data volumes |
| `MATCH_DEV_DB_PORT` | `25432` | PostgreSQL host port |
| `MATCH_DEV_KV_PORT` | `26379` | Valkey host port |
| `MATCH_DATABASE_URL` | Compose service `db` | Override with a dedicated PostgreSQL URL with migration privileges |
| `MATCH_REDIS_URL` | Compose service `kv` | Override with a dedicated Redis-compatible session store URL |
| `MATCH_DEV_APP_PORT` | `5173` | Vite listener on the development host |
| `MATCH_DEV_APP_ORIGIN` | `http://localhost:5173` | Browser origin for navigation and callbacks. Defaults to the selected app port. |
| `MATCH_DEV_DEX_PORT` | `5556` | Dex host port |
| `MATCH_DEV_DEX_ORIGIN` | `http://localhost:5556` | Shared issuer origin. An explicit origin takes precedence over the Dex port. |

All published development ports bind to `127.0.0.1`. The PostgreSQL database and user are both `matchwithus`. Both data services use the development password `dev-only`. To start a second instance, choose an unused project name and ports in a separate shell. Keep those settings for subsequent Compose commands in that shell.

```sh
unset MATCH_DATABASE_URL MATCH_REDIS_URL MATCH_DEV_APP_ORIGIN MATCH_DEV_DEX_ORIGIN
export COMPOSE_PROJECT_NAME=matchwithus-second
export MATCH_DEV_APP_PORT=35173 MATCH_DEV_DEX_PORT=35556
export MATCH_DEV_DB_PORT=35432 MATCH_DEV_KV_PORT=36379
bun run dev
```

### Use existing Unix sockets

The development server runs on the host. Set either or both URL overrides in the launcher shell using [the socket DSN formats](connections.md#4-set-the-urls) with paths visible to your host user. The production bind mounts and group settings apply only to containerized processes. Dex still starts in Compose.

### SSH forwarding

For a remote development host, start the launcher there. On your workstation, replace `dev-host` with the SSH target and keep this connection open.

```sh
ssh -N -o ExitOnForwardFailure=yes -L 5173:127.0.0.1:5173 -L 5556:127.0.0.1:5556 dev-host
```

Open [localhost:5173](http://localhost:5173) on the workstation. The development server redirects visits from other loopback origins to the configured app origin to keep login cookies on a single host. If the workstation's app port differs from the remote listener, set `MATCH_DEV_APP_ORIGIN` to the workstation origin before launching. Keep the Dex origin identical at both ends so discovery and the browser see the same issuer.

### Import a previous local database

This one-time import applies to the host PostgreSQL cluster created by the [v0.3.0 launcher](https://github.com/match-with-us/website/blob/v0.3.0/scripts/dev.sh). If you already use a dedicated database URL, keep that override. The new launcher leaves `.local/` untouched.

Stop the previous launcher and confirm its PostgreSQL process has stopped. Use `pg_ctl` and `pg_dump` from the major version in `.local/postgres/PG_VERSION`. Run both blocks in one Bash session as the original unprivileged user. Substitute the old `MATCH_DEV_DIR` path for `.local` if customized.

Export from a private **copy** of the stopped cluster. The previous launcher used the `postgres` database. Keep the copy and dump private because they contain account data.

```sh
mkdir -p artifacts/qa
transfer=$(mktemp -d "$PWD/artifacts/qa/import.XXXXXX")
(
  set -e
  test -n "$transfer"
  test ! -e .local/postgres/postmaster.pid
  cp -a .local/postgres/. "$transfer/pg"
  pg_ctl -D "$transfer/pg" -l "$transfer/postgres.log" \
    -o "-c listen_addresses='' -k '$transfer'" -w start
  trap 'pg_ctl -D "$transfer/pg" -m fast -w stop' EXIT
  pg_dump -h "$transfer" -U matchwithus -d postgres -Fc -f "$transfer/dev.dump"
)
```

After a successful export, choose a fresh project name. If the default database port is occupied, export an unused `MATCH_DEV_DB_PORT` first. Restore into the empty `matchwithus` database before starting the launcher. Keep the same project name on future launches to reuse the imported volume.

```sh
unset MATCH_DATABASE_URL MATCH_REDIS_URL
export COMPOSE_PROJECT_NAME=matchwithus-import
docker compose -f compose.dev.yaml up -d --wait db
docker compose -f compose.dev.yaml exec -T db pg_restore \
  --single-transaction --no-owner --no-privileges -U matchwithus -d matchwithus < "$transfer/dev.dump"
docker compose -f compose.dev.yaml exec -T db psql -U matchwithus -d matchwithus \
  -c 'SELECT count(*) FROM competitions'
```

Stop the old Dex container if it still occupies the issuer port. Run `bun run dev` with the same project name and keep the original Dex issuer so existing identities match. The new Valkey volume starts empty. Sign in again and check a known competition. The old `.local/dev.rdb` contains sessions and pending sign-ins and can stay with the old cluster.

## Where to make changes

| Area | Source and follow-up |
| --- | --- |
| Pages | [File routes](../../web/src/routes/), [React pages](../../web/src/pages/) and [shared components](../../web/src/components/). Vite regenerates `web/src/routeTree.gen.ts`. Include route changes and the generated tree together. |
| Page data | [Loader](../../web/src/lib/page.ts), [server projections](../../web/src/server/pages.ts) and [client queries](../../web/src/lib/api.ts). Match resource keys so a hydrated page can reuse the server result. |
| Interface | [Bilingual messages](../../web/src/lib/messages/), [theme and typography](../../web/src/styles/) and [font maintenance](fonts.md). Check both locales and themes at narrow and wide widths. |
| JSON API | [OpenAPI](../../api/openapi.yaml) and [handlers](../../web/src/server/api.ts). Run `bun run api:generate` and include `web/src/api-schema.d.ts`. |
| Schema | Add the next numbered SQL file to [migrations](../../web/migrations/) and append its filename to the [migration runner](../../web/src/server/migrate.ts). Exercise both fresh and populated databases. |

## Verification

The [root checklist](../../README.md#build-and-verify) lists the commands in order. Run `bun install --cwd web --frozen-lockfile` on a fresh checkout if you skipped the launcher. The API generator installs its own locked dependencies.

| Command | Coverage |
| --- | --- |
| `bun run build` | Production client and server bundles under `web/dist/` plus precompressed assets |
| `bun run check` | Application, unit and integration TypeScript checks plus Biome for web and tests |
| `bun run test` | Bun unit tests |
| `bun run test:integration` | Host Bun against PostgreSQL and Valkey in an isolated Compose project with random loopback ports. The runner removes its containers and volumes on exit. |
| `bun run test:e2e` | Production image with Dex, desktop and mobile Chromium, seeded load measurements and browser flows |
| `bun run test:e2e tunnel` | Vite module compression, source maps, the hot reload connection and concurrent sign-in through a simulated two-port SSH tunnel |
| `bun run test:e2e all` | Both browser suites with shared application and browser tooling, separate service data and a development Vite image, as in CI |

The [CI workflow](../../.github/workflows/ci.yaml) runs application checks and browser tests in parallel on pull requests, pushes to `main` and `v*` tags. A new push to the same branch or pull request cancels an outdated run. Version tags keep running. Only a version tag can start the release job once both jobs pass.

The checks job regenerates API types and compares them with Git. CI exercises PostgreSQL 18 and Redis 7.2. Local integration tests exercise PostgreSQL 18 and Valkey 9. The shared [integration script](../../scripts/integration.sh) migrates and writes fixtures directly into the disposable services specified by `MATCH_TEST_DATABASE_URL` and `MATCH_TEST_REDIS_URL`.

The browser job builds the production bundle inside Docker. The build compares the route tree checksum before and after generation. If it fails, run `bun run build` locally and review `git diff -- web/src/routeTree.gen.ts`. Include the generated file with the route changes.

### Browser reports

Playwright, Chromium and browser-test TypeScript checks run **only inside Docker**. The [test runner](../../scripts/test-e2e.sh) uses the [official Playwright image](../../compose.e2e.yaml) directly. It copies Bun from the application image into a temporary volume, installs locked dependencies and runs TypeScript checks inside Playwright. Combined runs share this volume while starting each suite with fresh service data.

Reports go to `artifacts/e2e/<project>/`. Combined runs use `production/` and `tunnel/` subdirectories. Set `MATCH_E2E_ARTIFACTS` to a distinct directory under `artifacts/` to name a run. Cleanup removes the test project's containers, volumes and local application images. The official browser image remains available for reuse.

Each suite saves `compose.log`. Production also writes `report/index.html`, `performance-production.json` and failure screenshots and traces in `results/`. Development writes `performance-vite.json` and failure screenshots in `tunnel-results/`.

Read the [performance probe](../../tests/e2e/performance.ts) by device, language and cache state. In production, `direct` measures cold visits to the populated Chinese directory. The `samples` array covers English and Chinese home-to-search navigation, including first paint, input completion, long tasks, last font response and result timing. Development runs the desktop home-to-search flow with an empty directory and a separate transfer budget for Vite modules.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Occupied port | Check `docker compose -f compose.dev.yaml ps`. Stop the previous instance or choose unused ports for each service. Vite uses a strict port. |
| Data service fails to start | Inspect `docker compose -f compose.dev.yaml logs db kv` and check any connection URL overrides. |
| Login loops or Dex cannot be reached | Compare `/api/v1/auth/providers` on the app with `http://localhost:5556/dex/.well-known/openid-configuration` on the default issuer. Check both SSH forwards and restart the launcher after changing origins. |
| Browser suite fails before tests | Check the Playwright container's install and TypeScript output, then the performance JSON. The production probe runs before the Playwright suite. |
