# Match with Us

Find university competitions, follow deadlines and publish announcements in Simplified Chinese or English. TanStack Start renders the pages and serves the [v1 API](api/openapi.yaml). Bun runs the production server. PostgreSQL holds directory and identity data, and Valkey stores sessions and pending sign-ins.

## Run locally

Use Bun 1.4.5, Node.js 24 for Vite, Docker Compose, Bash and `flock`. The default launcher also needs PostgreSQL 18 server tools (`initdb`, `pg_ctl`), `valkey-server` and `valkey-cli`. Run as an unprivileged user from the repository root.

```sh
bun run dev
```

Open [localhost:5173](http://localhost:5173), choose Example University and sign in with `learner@example.test` or `editor@example.test`. Both local accounts use `password`. Set a username and display name to publish or follow competitions.

The launcher installs locked dependencies, starts Dex, migrates the development database and runs Vite. PostgreSQL and Valkey use private sockets under `.local/`. Set `MATCH_DEV_DIR` to change that directory. Supplying `MATCH_DATABASE_URL` or `MATCH_REDIS_URL` replaces the corresponding local service. **Startup also migrates a supplied database.**

For SSH development, forward ports 5173 and 5556. The browser and server must reach Dex at the same issuer URL. Use `MATCH_DEV_APP_ORIGIN` and `MATCH_DEV_DEX_ORIGIN` to configure the public development origins. Ctrl-C stops the launcher and preserves data. Stop Dex separately with `docker compose -f compose.dev.yaml down`.

## Build and verify

```sh
bun install --cwd web --frozen-lockfile
bun run api:generate
bun run build
bun run check
bun run test
bun run test:integration
bun run test:e2e
bash scripts/test-dev-login.sh
```

The build generates the route tree and writes client and server bundles to `web/dist/`. Regenerate [API types](web/src/api-schema.d.ts) after changing OpenAPI. TypeScript, Biome and unit tests run locally. Integration tests create disposable PostgreSQL and Valkey instances. Playwright dependencies and browser test type checking stay inside Docker. The last two commands exercise the production image and the Vite sign-in flow in headless Compose projects. Find reports in `artifacts/e2e/`.

See [engineering documentation](docs/README.md) for architecture, migration decisions and font maintenance.

## Deploy with Docker Compose

[Compose](compose.yaml) runs a one-shot `migrate` job and the `app` service on the Linux host network. Provision PostgreSQL 18+, Valkey or Redis 7.2, and an HTTPS reverse proxy separately. The [Nginx example](deploy/nginx.conf) targets `127.0.0.1:8080` and excludes the OIDC callback from access logs.

1. Copy [config.example.yaml](deploy/config.example.yaml) to `deploy/config.yaml` and [matchwithus.env.example](deploy/matchwithus.env.example) to `deploy/matchwithus.env`. Keep credentials in the private environment file. The container's `bun` user needs read access to the mounted YAML.
2. Set the database URLs, HTTPS public origin and school credentials. Register each school's exact callback URL with its OIDC provider, such as `https://matchwith.us/api/v1/auth/callback/campus` for key `campus`. Use `name_claim` only for a verified real-name claim. Set `schools: []` for a public directory without sign-in.
3. Choose a release image. Compose defaults to the version tag in `compose.yaml`. To pin both services to a published digest, set `MATCH_IMAGE=ghcr.io/match-with-us/website@sha256:<digest>` in the project-root `.env` or export it in the shell. Use the image index digest for the release.

### Upgrade from v0.2.x

Stop the old application and take a restorable database backup before migrating. [Migration 00002](web/migrations/00002_instants.sql) keeps the stored start and exclusive end instants, then drops the date-only columns. An old all-day end becomes midnight after the final day in its original time zone. Rolling back to v0.2.x requires restoring the matching database backup.

When creating or editing a competition, supply an instant for both `start` and `end`, for example `"start": {"at": "2027-05-01T09:00:00+08:00"}`. Calendar days use Asia/Shanghai.

### Start and operate

For a published image, run `docker compose pull`. To test an unpublished working tree, build the local image in the same shell you will use for Compose and skip the pull.

```sh
export MATCH_IMAGE=matchwithus:local
docker build -t "$MATCH_IMAGE" .
```

After configuring the services and backing up any existing database, start the selected image.

```sh
docker compose config --quiet
docker compose up -d
docker compose ps -a
curl -fsS http://127.0.0.1:8080/healthz
```

The app starts after migration succeeds. Check `docker compose logs migrate app` for failures. The health check probes PostgreSQL and the session store.

To moderate a competition, replace `UUID` with its ID. Restoring a moderated listing preserves any author withdrawal.

```sh
docker compose exec app bun src/server/moderate.ts hide UUID
docker compose exec app bun src/server/moderate.ts restore UUID
```

SemVer release tags publish container images to GHCR. Deployment is manual.
