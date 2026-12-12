# Development

Run commands from the repository root on Linux. The [launcher](../../scripts/dev.sh) runs the TanStack Start development server and local data services as your user. Docker runs the development identity provider and the headless browser suites.

Both modes use the same Start routes, including the [v1 API handler](../../web/src/routes/api.v1.$.ts). The [Start plugin](../../web/vite.config.ts) uses Vite for hot reload, route generation and bundling. In production, [Bun](../../web/server.ts) serves the compiled client assets and sends application requests to `web/dist/server/server.js`. The production container runs only the Bun server.

## First run

Use Bun 1.4.5, Node.js 24 for Vite, Bash, `flock`, Docker with BuildKit and the Compose plugin. The default setup also needs PostgreSQL 18+ (`initdb`, `pg_ctl`), `valkey-server` and `valkey-cli` on `PATH`. PostgreSQL refuses to initialize a cluster as root.

Before launching, check whether your shell already sets `MATCH_DATABASE_URL` or `MATCH_REDIS_URL`. The launcher uses each supplied service in place of its private instance. **It applies pending migrations automatically.** Reserve those URLs for development data.

```sh
bun run dev
```

The launcher installs locked web dependencies, starts Dex in [Compose](../../compose.dev.yaml), prepares the database and session store, and runs Vite on `127.0.0.1:5173`. TanStack Start handles both page and API requests on this port.

1. Visit [localhost:5173](http://localhost:5173) and open the competition directory. A new database contains the bilingual tag dictionary and no competitions.
2. Open [the dashboard](http://localhost:5173/dashboard) and continue with Example University. The [Dex fixtures](../../deploy/dex.yaml) provide `learner@example.test` and `editor@example.test`. Both use `password`.
3. Choose a unique username of 3–32 lowercase letters, digits or underscores and a display name. Publish a test competition with a source and an end time after the start.
4. Use a separate browser profile for the other account. Follow the competition, then compare the dashboard, personal feed and author's list. The two accounts have the same permissions.

Ctrl-C stops Vite and the data services started by the launcher. Local data survives under the ignored `.local/` directory. To stop Dex separately, run `docker compose -f compose.dev.yaml down`.

## Local state and SSH

| Setting | Default | Use |
| --- | --- | --- |
| `MATCH_DEV_DIR` | `.local` | Directory for the lock, PostgreSQL cluster, Valkey snapshot, private sockets and logs |
| `MATCH_DATABASE_URL` | Private PostgreSQL socket | Dedicated development database with migration privileges |
| `MATCH_REDIS_URL` | Private Valkey socket | Dedicated Redis-compatible session store |
| `MATCH_DEV_APP_ORIGIN` | `http://localhost:5173` | Browser origin for canonical navigation and the school's callback |
| `MATCH_DEV_DEX_ORIGIN` | `http://localhost:5556` | HTTP origin shared by the browser and server. The launcher appends `/dex` and publishes the origin's port on loopback |

For a fresh private database without deleting your existing state, stop the launcher and run `MATCH_DEV_DIR="$PWD/.local/clean" bun run dev` with both external service URLs unset. Choose an unused directory. Changing the state directory leaves cookies in your browser, so use a fresh browser context to inspect first visits.

For a remote development host, start the launcher there. On your workstation, replace `dev-host` with the SSH target and keep this connection open.

```sh
ssh -N -o ExitOnForwardFailure=yes -L 5173:127.0.0.1:5173 -L 5556:127.0.0.1:5556 dev-host
```

Open [localhost:5173](http://localhost:5173) on the workstation. Vite redirects loopback aliases to the configured app origin before sign-in. If changing the forwarded app port, set `MATCH_DEV_APP_ORIGIN` accordingly. The remote Vite listener stays on 5173. Keep the Dex origin identical at both ends so discovery and the browser see the same issuer.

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
| `bun run build` | Production client and server bundles under `web/dist/` |
| `bun run check` | Application, unit and integration TypeScript checks plus Biome for web and tests |
| `bun run test` | Bun unit tests |
| `bun run test:integration` | Disposable socket-only PostgreSQL and Valkey instances in `artifacts/qa/`, removed on exit |
| `bun run test:e2e` | Production image with Dex, desktop and mobile Chromium, seeded load measurements and browser flows |
| `bun run test:e2e tunnel` | TanStack Start development mode, hot reload and concurrent sign-in through a simulated two-port SSH tunnel |
| `bun run test:e2e all` | Both browser suites with one image build and separate service data, as in CI |

The [CI workflow](../../.github/workflows/ci.yaml) runs application checks and browser tests in parallel. A new push to the same branch or pull request cancels an outdated run. Version tags keep running. Only a version tag can start the release job once both jobs pass.

The checks job regenerates API types and compares them with Git. It runs `bash scripts/integration.sh` against disposable services specified by `MATCH_TEST_DATABASE_URL` and `MATCH_TEST_REDIS_URL`. That script migrates and writes fixtures directly into those services.

The browser job builds the production bundle inside Docker. The build compares the route tree checksum before and after generation. If it fails, run `bun run build` locally and review `git diff -- web/src/routeTree.gen.ts`. Include the generated file with the route changes.

### Browser reports

Playwright, Chromium and browser-test TypeScript checks run **only inside Docker**. The [browser stage](../../Dockerfile) installs the locked test dependencies and type-checks them. The [test runner](../../scripts/test-e2e.sh) creates an isolated Compose project, copies the results to `artifacts/e2e/<project>/` and removes its test services and volumes. Combined runs use `production/` and `tunnel/` subdirectories. Set `MATCH_E2E_ARTIFACTS` to a distinct output directory under `artifacts/` to keep a named run.

The production run writes `report/index.html`, `compose.log`, failure screenshots and traces under `results/`, and `performance-production.json`. The development run writes `performance-vite.json` and failure screenshots under `tunnel-results/`.

Read the [performance probe](../../tests/e2e/performance.ts) by device, language and cache state. For production, compare the cold direct-directory samples separately from incremental home-to-search navigation. Check the first visible result, input completion, transfer totals and last font download alongside first paint. Vite serves development modules and uses a separate transfer budget.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Launch lock or occupied port | Stop the previous launcher. Vite uses a strict port. Changing `MATCH_DEV_DIR` alone cannot free it. |
| Data service fails to start | Inspect `postgres.log` and `valkey.log` in the state directory. For Unix socket path errors, use a shorter checkout or state directory path. |
| Login loops or Dex cannot be reached | Compare `/api/v1/auth/providers` on the app with `http://localhost:5556/dex/.well-known/openid-configuration` on the default issuer. Check both SSH forwards and restart the launcher after changing origins. |
| Browser suite fails before tests | Check Docker build output for browser TypeScript errors and the performance JSON for early failures. The production probe runs before the Playwright suite. |
