# Match with Us

Find university competitions, compare deadlines and publish announcements in Simplified Chinese or English. The [landing page](web/src/pages/Home.tsx) at `/` and the directory at `/competition` are public. Members can follow competitions and check their agenda at `/dashboard`.

TanStack Start serves the pages and the [v1 API](api/openapi.yaml). Bun runs the production server. PostgreSQL holds competition and identity data. Valkey or Redis stores sessions and pending sign-ins.

[v0.3.0](https://github.com/match-with-us/website/releases/tag/v0.3.0) includes a database migration and a change to schedule inputs. Read the [upgrade notes](#upgrade-from-v02x) before connecting an existing database.

## Run locally

The default Linux setup uses Bun 1.4.5, Node.js 24, Docker Compose, Bash, `flock`, PostgreSQL 18 server tools, `valkey-server` and `valkey-cli`. From the repository root, run as an unprivileged user with a dedicated development database. The launcher automatically migrates the database, including one supplied via `MATCH_DATABASE_URL`.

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

[Compose](compose.yaml) runs the migration and Bun application on a project-specific bridge. Only the application publishes a port, `127.0.0.1:8080` by default, for the host's HTTPS proxy. Provision PostgreSQL and Valkey or Redis separately. The [deployment guide](docs/guides/deployment.md) covers connectivity, OIDC, backups and health checks.

**Moving from v0.3.0 host networking?** This checkout uses the same published image with a new Compose network. [Update the listener and data service addresses together](docs/guides/deployment.md#move-from-host-networking) before recreating the containers.

### Upgrade from v0.2.x

Use the [Compose file](compose.yaml) with its matching image. The v0.2.x file invokes the old Go migration command. [Rehearse the upgrade](docs/guides/deployment.md#prepare-an-upgrade) on a restored database first.

Stop the old application and take a restorable database backup before migrating. [Migration 00002](web/migrations/00002_instants.sql) preserves the stored start and exclusive end instants, then drops the old input columns. An old all-day end becomes midnight after the final day in its original time zone. A return to v0.2.x requires the [matching database backup and previous runtime](docs/guides/deployment.md#roll-back).

Update API clients to send an instant for both `start` and `end`, for example `"start": {"at": "2027-05-01T09:00:00+08:00"}`. Calendar days use Asia/Shanghai.
