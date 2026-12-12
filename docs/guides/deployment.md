# Deployment and recovery

The [production Compose file](../../compose.yaml) starts a one-shot migration and a Bun application on a project-specific bridge. Both use the same image, environment file and read-only YAML. Only the application publishes a port. Run Compose commands from the repository root.

The host's HTTPS proxy connects to `127.0.0.1:8080`. Docker forwards that traffic to port 8080 inside the app container. PostgreSQL and the session store are managed separately. Existing installations should read [Move from host networking](#move-from-host-networking) before switching.

## Prepare the host

- Use Docker Engine with the Compose plugin on Linux. Use Engine 28 or newer for the [loopback publishing behavior](https://docs.docker.com/engine/network/port-publishing/) described here.
- Use PostgreSQL 18 or newer. The [initial schema](../../web/migrations/00001_initial.sql) uses `uuidv7()`. Provision a dedicated database and a role that can create and alter the application objects.
- Provision a dedicated Valkey or Redis instance compatible with Redis 7.2 commands. It holds seven-day sessions and ten-minute OIDC transactions. Losing this state signs users out.
- Configure DNS and TLS for the public origin. Adapt the [Nginx example](../../deploy/nginx.conf) to the domain, certificate paths and loopback listener. Forward every path, including `/_serverFn/`, and preserve the browser host and scheme. Keep OIDC callback query strings out of access logs at each proxy.
- Honor the application's cache headers. Hashed assets under `/assets/` are immutable. HTML, server functions and API responses can depend on the session. The Bun server accepts request bodies up to 512 KiB.

## Select an image

The bridge configuration in this checkout runs the published `ghcr.io/match-with-us/website:v0.3.0` image on Linux amd64 and arm64. The [v0.3.0 source archive](https://github.com/match-with-us/website/releases/tag/v0.3.0) still contains the older host-network Compose file. After configuring the service files, run `docker compose pull`. For a digest pin, set `MATCH_IMAGE=ghcr.io/match-with-us/website@sha256:<digest>` in the repository-root `.env` before pulling.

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
| `development` | Keep `false` for production. This requires HTTPS origins and sets secure authentication cookies. |
| `MATCH_DATABASE_URL` | PostgreSQL URL reachable from both containers. Use the database provider's verified TLS settings for remote services. |
| `MATCH_REDIS_URL` | URL of the authenticated Valkey or Redis service reachable from the application. |

### Connect to data services

Use a private hostname reachable from the bridge for each service. For services on the Docker host, both containers map `host.docker.internal` to [Docker's host gateway](https://docs.docker.com/compose/how-tos/networking/). A service listening only on the host's `127.0.0.1` cannot receive connections through that gateway.

With the default project name, these commands show the host address and the project subnet. The first command creates the network and runs a DNS query without starting the application or applying migrations.

```sh
docker compose run --rm --no-deps app -e 'console.log(await Bun.dns.lookup("host.docker.internal"))'
docker network inspect matchwithus_default --format '{{(index .IPAM.Config 0).Subnet}}'
```

Bind host services to a private interface reachable from the project. Restrict PostgreSQL access in `pg_hba.conf` to the application database, role and source subnet. Configure Valkey or Redis authentication and restrict access with the host firewall. Keep both data ports off public interfaces. Recheck the subnet after recreating the network.

### Move from host networking

1. Save the old Compose file, configuration and environment file together. Stage the bridge files separately. Keep the old application's loopback listener until it has stopped.
2. Prepare [data service access](#connect-to-data-services). Replace any host loopback addresses in the staged URLs. Keep the same database, session store, credentials and public origin. The bridge change alone requires no data migration.
3. Stop the old app using its original Compose file. Switch to the new Compose file, set `listen: "0.0.0.0:8080"` in the staged YAML and install the updated environment file. Starting the old host-network service with this listener would expose it on all host interfaces.
4. [Start and verify](#start-and-verify) the bridge deployment. To revert this network-only change, stop the bridge deployment and restore the previous Compose file and both private files together.

### University sign-in

Set `schools: []` for a public directory without sign-in. To enable sign-in, give each school a unique key, bilingual name, exact issuer URL, client ID and client secret. The example uses `MATCH_OIDC_ISSUER`, `MATCH_OIDC_CLIENT_ID` and `MATCH_OIDC_CLIENT_SECRET`. Additional schools can use their own environment variable names. Keys start with a lowercase letter or digit, allow lowercase letters, digits and hyphens, and have at most 63 characters.

Register an authorization-code client with PKCE and the exact redirect URI `<public_url>/api/v1/auth/callback/<key>`. For key `campus` on the example host, register `https://matchwith.us/api/v1/auth/callback/campus`. Each issuer must be unique. Existing accounts are identified by the issuer and subject, so preserve both across upgrades.

The default scopes are `openid` and `profile`. Custom scopes must include `openid`. The application removes `offline_access`. Set `name_claim` only if the issuer verifies that claim as a real name. Omit it otherwise.

### Community destinations

With `social_links: []`, the footer shows X and Discord as coming soon. Match either label case-insensitively to activate its link. Additional labels follow those two. Supply a complete URL for each configured entry.

```yaml
social_links:
  - label: Discord
    url: https://discord.gg/your-invite
```

## Prepare an upgrade

For a fresh database, continue to [startup](#start-and-verify). For a network-only change on v0.3.0, follow [Move from host networking](#move-from-host-networking). For an upgrade from v0.2.x, save the deployed image digest or executable, its matching deployment files, configuration and secrets. The old and new migration commands differ. Review the [schedule change](../../README.md#upgrade-from-v02x) with API consumers.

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

3. In a **separate staging checkout**, set `MATCH_DATABASE_URL` in `deploy/matchwithus.env` to the restored database and `MATCH_REDIS_URL` to a dedicated staging session store. Run `docker compose -p matchwithus-rehearsal run --rm --no-deps migrate` there. Compare row counts, a known all-day competition and a timed competition with the source.

4. At cutover, pause traffic and stop the old application using its current supervisor. For Compose, use `docker compose stop app` in the old deployment. Repeat step 1 after writes stop and keep this final backup with the previous runtime. Switch to the new deployment files before starting the new services.

The [migration runner](../../web/src/server/migrate.ts) takes a transaction-level advisory lock and uses the existing `goose_db_version` ledger. A fresh database runs all migrations. An existing v0.2.x database runs [00002](../../web/migrations/00002_instants.sql). Pending SQL and ledger changes commit together.

## Start and verify

```sh
docker compose config --quiet
docker compose up -d
docker compose ps -a
docker compose port app 8080
docker compose logs --tail=80 migrate app
curl -fsS http://127.0.0.1:8080/healthz
curl -fsS http://127.0.0.1:8080/api/v1/auth/providers
```

Expect `migrate` to exit with code 0 and `app` to stay running. The health endpoint returns `ok` after a PostgreSQL query and session-store ping. The providers endpoint lists the configured public school names and keys. Through HTTPS, verify the landing page, a directory search and an existing record if available. If sign-in is enabled, check the callback, `/dashboard` and logout before reopening traffic.

After configuration changes, recreate the app with `docker compose up -d --force-recreate app` to reload the YAML and environment.

## Roll back

Stop the new application and keep traffic paused. If migration failed before commit, confirm the original schema version in `goose_db_version`. If migration 00002 committed, restore the final pre-upgrade dump into a new empty database and point the previous configuration at that database. Keep the upgraded database for reconciliation if it received further writes. The backup contains data only up to the cutover.

Restore the previous runtime **and its matching deployment files**. Use a fresh session store if the restored account state has diverged. Start the previous service, check health, confirm a known competition and sign in before reopening traffic.

## Troubleshooting and moderation

| Symptom | First check |
| --- | --- |
| Image pull fails | Confirm the chosen tag has been published or select the local build. Check `docker compose config --images`. |
| Migration exits nonzero | Inspect `docker compose logs migrate`, mounted YAML permissions, required environment variables, PostgreSQL version and object ownership. Correct the cause before rerunning startup. |
| Proxy returns 502 | Check `docker compose port app 8080`, the Nginx upstream and the listener inside the container. |
| Health endpoint returns 503 | Check the data service URLs, private listeners, authentication and access from the project subnet. |
| Login fails or writes return 403 | Compare the browser origin, `public_url`, registered callback and school key. Check issuer discovery from the app host. |

To hide a competition, substitute its ID for `UUID` in `docker compose exec app bun src/server/moderate.ts hide UUID`. Use `restore` in place of `hide` to remove the moderation flag. An author's independent withdrawal remains in effect.
