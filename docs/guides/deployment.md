# Deployment and recovery

The [production Compose file](../../compose.yaml) starts a one-shot migration and a Bun application on a project-specific bridge. Both use the same image, environment file and read-only YAML. Only the application publishes a port. Run Compose commands from the repository root.

The host's HTTPS proxy connects to `127.0.0.1:27431`. Docker forwards that traffic to port 8080 inside the app container. PostgreSQL and the session store are managed separately. For services on the same host, see [Unix sockets](connections.md#unix-sockets) or [a named bridge and UFW](connections.md#tcp-and-ufw).

## Prepare the host

- Use Docker Engine with the Compose plugin on Linux. Use Engine 28 or newer for the [loopback publishing behavior](https://docs.docker.com/engine/network/port-publishing/) described here.
- Use PostgreSQL 18 or newer. The [initial schema](../../web/migrations/00001_initial.sql) uses `uuidv7()`. Provision a dedicated database and a role that can create and alter the application objects.
- Provision a dedicated Valkey or Redis instance compatible with Redis 7.2 commands. It holds seven-day sessions, ten-minute OIDC transactions, OAuth registrations and grants. Losing this state signs users out and requires assistants to reconnect.
- Configure DNS and TLS for the public origin. Adapt the [Nginx example](../../deploy/nginx.conf) to the domain, certificate paths and loopback listener. Forward every path, including `/_serverFn/`, and preserve the browser host and scheme. Keep OIDC callback query strings out of access logs at each proxy.
- Honor the application's cache headers. Hashed assets under `/assets/` are immutable. HTML, server functions and API responses can depend on the session. The Bun server accepts request bodies up to 512 KiB.

## Select an image

Use the Compose file and any overrides from the same [release](https://github.com/match-with-us/website/releases) as the image. The default tag in `compose.yaml` selects the matching Linux amd64 or arm64 image. After configuring the service files, run `docker compose pull`. For a digest pin, set `MATCH_IMAGE=ghcr.io/match-with-us/website@sha256:<digest>` in the repository-root `.env` before pulling.

To test a local build in isolation, use BuildKit and keep the exported value in the shell running Compose.

```sh
export MATCH_IMAGE=matchwithus:local
docker build -t "$MATCH_IMAGE" .
```

A shell export takes precedence over `.env`. Run `unset MATCH_IMAGE` after testing to restore the configured image. The [CI workflow](../../.github/workflows/ci.yaml) publishes release images on validated version tags. Deployments are manual.

## Configure the application

For a new installation, create the two private files from the [YAML template](../../deploy/config.example.yaml) and [environment template](../../deploy/matchwithus.env.example). For an upgrade, compare them with the existing files and retain the configured values.

```sh
cp -n deploy/config.example.yaml deploy/config.yaml
cp -n deploy/matchwithus.env.example deploy/matchwithus.env
chmod 600 deploy/matchwithus.env
```

Keep credentials in `deploy/matchwithus.env`. Compose supplies those values to both containers. The container's `bun` user needs read access to `deploy/config.yaml`, mounted at `/etc/matchwithus/config.yaml`. The [configuration loader](../../web/src/server/config.ts) expands the template's `${VARIABLE}` references after parsing YAML and rejects unknown fields or missing referenced variables.

| Setting | Operator choice |
| --- | --- |
| `listen` | Use `0.0.0.0:8080` inside the container so Docker can reach the application through its bridge interface. |
| `MATCH_HTTP_PORT` | Optional host port. Set it in the repository-root `.env` or shell, outside `deploy/matchwithus.env`. If changed, update both Nginx upstreams and the checks below. The host binding stays on `127.0.0.1`. |
| `public_url` | Exact browser-facing HTTPS origin, with no path, query or fragment. The application uses it for write-origin checks and callbacks. |
| `mcp_enabled` | Defaults to true when schools are configured. Set false to disable external AI connections. |
| `development` | Keep `false` for production. This requires HTTPS origins and sets secure authentication cookies. |
| `MATCH_DATABASE_URL` | PostgreSQL URL reachable from both containers. Use the database provider's verified TLS settings for remote services. |
| `MATCH_REDIS_URL` | URL of the authenticated Valkey or Redis service reachable from the application. |

### Connect to data services

The [connection guide](connections.md) covers service authentication, permissions, verification and rollback. The application and migration share PostgreSQL. Only the application connects to Valkey or Redis.

| Deployment | Compose files | Service settings |
| --- | --- | --- |
| Default TCP | [compose.yaml](../../compose.yaml) | Use private service URLs reachable from the bridge. |
| Host PostgreSQL socket | Add [compose.postgres-socket.yaml](../../compose.postgres-socket.yaml) | Set a socket directory in the PostgreSQL URL's `host` parameter. |
| Host Valkey or Redis socket | Add [compose.redis-socket.yaml](../../compose.redis-socket.yaml) | Use `unix:///run/valkey/valkey.sock` with the actual filename and credentials. |
| Stable Linux bridge name for UFW | Add [compose.bridge.yaml](../../compose.bridge.yaml) | The default interface name is `br-matchwithus`. Set `MATCH_BRIDGE_NAME` for additional installations. |

The overrides can be combined. Select them in the repository-root `.env` using `COMPOSE_FILE`. Keep credentials in `deploy/matchwithus.env`. The socket approach needs no inbound data ports. The TCP approach can filter host connections by bridge interface, while PostgreSQL still checks role, database and source address.

### Upgrade from v0.3.x

Keep the existing URLs and bridge. Stop writes, [back up](#prepare-an-upgrade) and run [migration 00003](../../web/migrations/00003_publication.sql) with the matching v0.4.0 image. It maps withdrawals to unpublished entries, preserves authors and follows, and changes the schedule view. Do not run v0.3.x against the upgraded database. Update consumers to accept null dates and the registration status. A pre-upgrade creation retry may return 409. Check the author's existing listings before issuing a new request.

When upgrading from v0.3.1 with a Valkey socket URL, check its query parameters. Since v0.3.2, credentials and the selected database take effect. For an optional transport switch, [verify the mounts](connections.md#verify-and-recover) before cutover. Changing the Linux interface name requires [network recreation](connections.md#optional-stable-interface).

### Move from host networking

1. Save the old Compose file, configuration and environment file together. Stage the bridge files separately. Update both Nginx upstreams to `127.0.0.1:27431` for cutover or set `MATCH_HTTP_PORT=8080` to keep the old upstream. Keep the old application's loopback listener until it has stopped.
2. Prepare [data service access](#connect-to-data-services). Replace any host loopback addresses in the staged URLs. Keep the same database, session store, credentials and public origin. The bridge change alone requires no data migration. For host TCP services, [check the gateway and UFW rules](connections.md#tcp-and-ufw).
3. Stop the old app using its original Compose file. Switch to the new Compose file, set `listen: "0.0.0.0:8080"` in the staged YAML and install the updated environment file. Starting the old host-network service with this listener would expose it on all host interfaces.
4. [Start and verify](#start-and-verify) the bridge deployment. To revert this network-only change, stop the bridge deployment and restore the previous Compose file and both private files together.

### University sign-in

Set `schools: []` for a public directory without sign-in. To enable sign-in, give each school a unique key, bilingual name, exact issuer URL, client ID and client secret. The example uses `MATCH_OIDC_ISSUER`, `MATCH_OIDC_CLIENT_ID` and `MATCH_OIDC_CLIENT_SECRET`. Additional schools can use their own environment variable names. Keys start with a lowercase letter or digit, allow lowercase letters, digits and hyphens, and have at most 63 characters.

Register an authorization-code client with PKCE and the exact redirect URI `<public_url>/api/v1/auth/callback/<key>`. For key `campus` on the example host, register `https://matchwith.us/api/v1/auth/callback/campus`. Each issuer must be unique. Existing accounts are identified by the issuer and subject, so preserve both across upgrades.

The default scopes are `openid` and `profile`. Custom scopes must include `openid`. The application removes `offline_access`. Set `name_claim` only if the issuer verifies that claim as a real name. Omit it otherwise.

### Remote MCP

The Bun application serves `/mcp` and OAuth on the same public origin. It uses the configured school sign-in. No model key, second port or additional school redirect URI is needed. Cloud clients must be able to reach this origin over HTTPS.

Forward `/mcp`, `/connect`, `/oauth/*` and `/.well-known/oauth-*` without rewriting paths, stripping the Authorization header, logging query strings or caching responses. Check that proxy rules for dotfiles allow OAuth discovery. The [Nginx sample](../../deploy/nginx.conf) disables access logs on the sensitive paths. Avoid logging request bodies and credentials at intermediate proxies.

```sh
site=https://matchwith.us
curl -fsS "$site/.well-known/oauth-protected-resource/mcp"
curl -fsS "$site/.well-known/oauth-authorization-server"
curl -si -X POST "$site/mcp" | head
```

Use your own origin. Expect JSON discovery metadata and an unauthenticated 401 with a Bearer challenge pointing at that resource metadata. Test a [connection](import.md#import-with-a-connected-assistant) with a dedicated member account. Verify the returned edit link works only for that account and revoke the connection in Security.

Set `mcp_enabled: false` and recreate the app to disable both endpoints and the connection UI. Existing competitions and manual publishing remain available. Disabling access does not delete grants. Revoke unwanted connections before disabling if they should stay revoked after re-enabling.

### Community destinations

With `social_links: []`, the footer shows X and Discord as coming soon. Match either label case-insensitively to activate its link. Additional labels follow those two. Supply a complete URL for each configured entry.

```yaml
social_links:
  - label: Discord
    url: https://discord.gg/your-invite
```

## Prepare an upgrade

For a fresh database, continue to [startup](#start-and-verify). For any v0.3.x deployment, [review migration 00003](#upgrade-from-v03x). For v0.3.0, follow [Move from host networking](#move-from-host-networking). For an upgrade from v0.2.x, save the deployed image digest or executable, its matching deployment files, configuration and secrets. The old and new migration commands differ. Review the [schedule change](../../README.md#upgrade-from-v02x) with API consumers.

1. Rehearse on an isolated restore first. Use PostgreSQL client tools compatible with the server. Export `PGHOST`, `PGPORT`, `PGUSER` and `PGDATABASE` for the source and use a protected password file. Set `BACKUP_DIR` to private storage outside the checkout. Verify the target before taking the dump.

   ```sh
   psql -X -c 'SELECT current_database(), current_user, count(*) AS competitions FROM competitions'
   umask 077
   backup="${BACKUP_DIR:?}/matchwithus-$(date -u +%Y%m%dT%H%M%SZ).dump"
   pg_dump --format=custom --file="$backup" "${PGDATABASE:?}"
   ```

2. Have the database owner provision an empty rehearsal database. Restore as its application owner, using `REHEARSAL_DB` for the new database name. Set the target host, port and user explicitly if they differ from the source.

   ```sh
   pg_restore --exit-on-error --no-owner --no-privileges --dbname="${REHEARSAL_DB:?}" "$backup"
   ```

3. In a **separate staging checkout**, set `MATCH_DATABASE_URL` in `deploy/matchwithus.env` to the restored database and `MATCH_REDIS_URL` to a dedicated staging session store. If using a named bridge, choose a separate interface name for the rehearsal. Run `docker compose -p matchwithus-rehearsal run --rm --no-deps migrate` there. Compare competition and follow counts. Confirm the old withdrawn count matches the unpublished count, test a hidden listing with another account and check existing instants.

4. At cutover, pause traffic and stop the old application using its current supervisor. For Compose, use `docker compose stop app` in the old deployment. Repeat step 1 after writes stop and keep this final backup with the previous runtime. Switch to the new deployment files before starting the new services.

The [migration runner](../../web/src/server/migrate.ts) takes a transaction-level advisory lock and uses the existing `goose_db_version` ledger. A fresh database runs all migrations. A v0.2.x database runs [00002](../../web/migrations/00002_instants.sql) followed by 00003. Pending SQL and ledger changes commit together.

## Start and verify

```sh
docker compose config --quiet
docker compose up -d
docker compose ps -a
docker compose port app 8080
docker compose logs --tail=80 migrate app
curl -fsS --retry 8 --retry-all-errors --retry-delay 1 http://127.0.0.1:27431/healthz
curl -fsS http://127.0.0.1:27431/api/v1/auth/providers
```

Expect `migrate` to exit with code 0 and `app` to stay running. The health endpoint returns `ok` after a PostgreSQL query and session-store ping. The providers endpoint lists the configured public school names and keys. Through HTTPS, verify the landing page, a directory search and an existing record if available. If sign-in is enabled, check the callback, `/dashboard` and logout before reopening traffic.

After configuration changes, recreate the app with `docker compose up -d --force-recreate app` to reload the YAML and environment.

## Roll back

Stop the new application and keep traffic paused. If migration failed before commit, confirm the original schema version in `goose_db_version`. If migration 00003 committed, restore the final pre-upgrade dump into a new empty database and point the previous configuration at that database. Keep the upgraded database for reconciliation if it received further writes. The backup contains data only up to the cutover.

Restore the previous runtime **and its matching deployment files**. Use a fresh session store if the restored account state has diverged. Start the previous service, check health, confirm a known competition and sign in before reopening traffic.

## Troubleshooting and moderation

| Symptom | First check |
| --- | --- |
| Image pull fails | Confirm the chosen tag has been published or select the local build. Check `docker compose config --images`. |
| Migration exits nonzero | Inspect `docker compose logs migrate`, mounted YAML permissions, required environment variables, PostgreSQL version and object ownership. Correct the cause before rerunning startup. |
| Proxy returns 502 | Check `docker compose port app 8080`, the Nginx upstream and the listener inside the container. |
| Health endpoint returns 503 | Check the [two connections](connections.md#verify-and-recover), credentials and socket permissions or TCP listeners and firewall. |
| Login fails or writes return 403 | Compare the browser origin, `public_url`, registered callback and school key. Check issuer discovery from the app host. |

To hide a competition, substitute its ID for `UUID` in `docker compose exec app bun src/server/moderate.ts hide UUID`. Use `restore` in place of `hide` to remove the moderation flag. Restoring a moderated competition does not change the author's publication choice.
