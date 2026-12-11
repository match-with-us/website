# Match with Us

A university competition directory with school single sign-on, public submissions, tag filters and personal calendars. The interface is available in Simplified Chinese and English. The application ships as a Go executable with its web frontend and migrations embedded.

## Run locally

Development uses Go 1.27.5, Bun 1.4.5, PostgreSQL 18+, Valkey, Docker Compose and Bash. The default launcher expects PostgreSQL's server tools, the Valkey server and CLI, and `flock` on the path. Run it as your own user.

```sh
bun run dev
```

Open **http://localhost:5173**. Choose Example University and sign in with `learner@example.test` and password `password`. A second development identity is `editor@example.test` with the same password. Complete the username and display name before publishing or following. Vite serves development assets and sends page navigations and API requests to Go on port 8080. With SSH, forward ports 5173 and 5556. Vite redirects loopback aliases to the configured app origin before sign-in. The launcher accepts `MATCH_DEV_APP_ORIGIN` and `MATCH_DEV_DEX_ORIGIN` for custom origins. Both the browser and the Go process must be able to reach the configured Dex issuer.

The launcher starts Dex on loopback port 5556 using its official image. PostgreSQL and Valkey use private Unix sockets and data under `.local/`. Set `MATCH_DEV_DIR` to choose another development data directory. Ctrl-C stops the foreground services and preserves development data. Run `docker compose -f compose.dev.yaml down` to stop the separate development issuer. Set `MATCH_DATABASE_URL` and/or `MATCH_REDIS_URL` before starting to use existing local services. For a deliberate pre-1.0 schema rebuild, stop the launcher, move `.local` to a backup path, and launch again.

## Build and verify

```sh
bun run api:generate
bun run build
bun run check
bun run test:integration
bun run test:e2e
```

The build writes `bin/matchwithus`. `bun run test` runs the frontend date-boundary and Go unit tests. The integration runner provisions a disposable PostgreSQL cluster and Valkey instance and covers identity, visibility, schedule boundaries, filters and session revocation. The browser runner uses an isolated Compose project with the built application, Dex, PostgreSQL, Valkey and a headless Playwright container. Desktop and phone viewport tests run without a display server. Reports, failure screenshots, traces and Compose logs are copied into `artifacts/e2e/`. Test accounts are local fixtures.

The OpenAPI source is [api/openapi.yaml](api/openapi.yaml). Regenerate the checked-in TypeScript definitions after edits. The database schema and curated bilingual tag dictionary are in [the v0.1.0 migration](internal/store/migrations/00001_initial.sql). Run sqlc against `sqlc.yaml` after editing typed queries. See [engineering documentation](docs/README.md) for the architecture and product model.

## Production configuration

Prepare PostgreSQL 18 or newer, a Redis-compatible service supporting Redis OSS 7.2 commands, Nginx with HTTPS, and OIDC credentials granted by the participating institution. Copy [the YAML example](deploy/config.example.yaml) and [environment example](deploy/matchwithus.env.example), then set the public origin, database URLs and school credentials. Each issuer needs its exact callback URL registered, for example `https://matchwith.us/api/v1/auth/callback/campus` for school key `campus`. Configure `name_claim` only for a claim the issuer verifies as a real name. School authorization establishes a local session. The application filters `offline_access` from requested scopes and stores the local identity and authorized profile fields. To run a public catalogue before onboarding the first issuer, set `schools: []`.

**Compose on Linux.** Save the configured files as `deploy/config.yaml` and `deploy/matchwithus.env`. Supply the desired release image with `MATCH_IMAGE`. Run `docker compose up -d` to run the migration job and start the application. The container uses host networking and binds the configured loopback address so the existing host database, Redis and reverse proxy can reach it. Protect the environment file and keep it outside version control. The example mounted YAML contains references to environment variables and must be readable by the container's runtime UID 65532.

**Single binary.** Verify the release binary against `SHA256SUMS` and install the appropriate architecture as `/usr/local/bin/matchwithus`. Place the configured YAML and environment file under `/etc/matchwithus/` as `config.yaml` and `matchwithus.env`. Install [the systemd unit](deploy/matchwithus.service), reload systemd and start `matchwithus.service`. The unit passes credentials to its dynamic user and runs migrations before serving. Use [the Nginx example](deploy/nginx.conf) with your domain and certificate paths.

Operators with the database configuration can use `matchwithus --config <file> competition hide <uuid>` and `competition restore <uuid>`. Restoration preserves an author's independent withdrawal. Run these commands in an environment that supplies the configuration's secret references.

PRs validate builds and behavior. SemVer tags publish the container and Linux amd64/arm64 binaries with checksums through GitHub Actions. Production deployment is manual.
