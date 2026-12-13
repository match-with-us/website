# Match with Us

Find university competitions, compare deadlines and publish announcements in Simplified Chinese or English. The [landing page](web/src/pages/Home.tsx) at `/` and the directory at `/competition` are public. Members can follow competitions and check their agenda at `/dashboard`.

Members can [save unpublished competitions or import notices through MCP](docs/guides/import.md). Review each listing before publishing. Use the same hashtag for regional contests or rounds and follow individual events.

TanStack Start serves the pages, [v1 API](api/openapi.yaml) and remote MCP endpoint. Bun runs the production server. PostgreSQL holds competition and identity data. Valkey or Redis stores sessions, pending sign-ins and revocable OAuth connections.

[Run locally](#run-locally) · [Deploy](#deploy-with-docker-compose) · [Engineering guides](docs/README.md) · [Latest release](https://github.com/match-with-us/website/releases/latest)

## Run locally

Use Bun 1.4.5, Bash and Docker Compose. The launcher runs TanStack Start on the host and starts PostgreSQL, Valkey and Dex in Docker. It automatically migrates the development database, including one supplied via `MATCH_DATABASE_URL`. To keep data from the old launcher, [import the previous database](docs/guides/development.md#import-a-previous-local-database) before the first run.

```sh
bun run dev
```

Open [localhost:5173](http://localhost:5173), choose Example University and sign in with `learner@example.test` or `editor@example.test`. Both local accounts use `password`. Set a username and display name to publish or follow competitions.

The [development guide](docs/guides/development.md) covers SSH forwarding, local data, the source tree, tests and debugging.

## Build and verify

```sh
bun install --cwd web --frozen-lockfile
bun run api:generate
bun run build
bun run check
bun run test
bun run test:integration
bun run test:e2e all
```

TanStack Start uses Vite for local development and bundling. The build generates the route tree and writes client and server bundles to `web/dist/`. The final command tests the same Start application in production and development. Playwright and its type checks run entirely in Docker. Find both reports under `artifacts/e2e/`.

See the [engineering documentation](docs/README.md) for the current plan, architecture and font maintenance.

## Deploy with Docker Compose

[Compose](compose.yaml) runs the migration and Bun application on a project-specific bridge. Only the application publishes a port, `127.0.0.1:27431` by default, for the host's HTTPS proxy. Provision PostgreSQL and Valkey or Redis separately. The [deployment guide](docs/guides/deployment.md) covers connectivity, OIDC, backups and health checks.

Use TCP by default. On a Linux host you can [mount PostgreSQL and Valkey sockets independently](docs/guides/connections.md#unix-sockets) or [give the bridge a stable name for UFW](docs/guides/connections.md#tcp-and-ufw).

**Moving from v0.3.0 host networking?** Point the proxy at port 27431 or set `MATCH_HTTP_PORT=8080` to keep the previous upstream. [Update the listener and data service addresses together](docs/guides/deployment.md#move-from-host-networking) before recreating the containers.

### Upgrade to v0.4.0

[Stop writes and back up the database](docs/guides/deployment.md#prepare-an-upgrade) before running migration 00003. Existing listings retain their IDs and follows. Withdrawn competitions become unpublished. Update API consumers to accept missing times and a registration period, and [check the proxy routes for MCP](docs/guides/deployment.md#remote-mcp).

### Upgrade from v0.2.x

Use the [Compose file](compose.yaml) with its matching image. The v0.2.x file invokes the old Go migration command. [Rehearse the upgrade](docs/guides/deployment.md#prepare-an-upgrade) on a restored database first.

Stop the old application and take a restorable database backup before migrating. [Migration 00002](web/migrations/00002_instants.sql) preserves the stored start and exclusive end instants, then drops the old input columns. An old all-day end becomes midnight after the final day in its original time zone. A return to v0.2.x requires the [matching database backup and previous runtime](docs/guides/deployment.md#roll-back).

Send each known boundary as an instant, for example `"start": {"at": "2027-05-01T09:00:00+08:00"}`. Calendar days use Asia/Shanghai.
