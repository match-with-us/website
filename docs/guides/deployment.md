# Deployment and recovery

The [production Compose file](../../compose.yaml) starts a one-shot migration and a Bun application on the Linux host network. Both use the same image, environment file and read-only YAML. The host provides the data services and HTTPS proxy. Run Compose commands from the repository root.

## Prepare the host

- Use PostgreSQL 18 or newer. The [initial schema](../../web/migrations/00001_initial.sql) uses `uuidv7()`. Provision a dedicated database and a role that can create and alter the application objects.
- Provision a dedicated Valkey or Redis instance compatible with Redis 7.2 commands. It holds seven-day sessions and ten-minute OIDC transactions. Losing this state signs users out.
- Configure DNS and TLS for the public origin. Adapt the [Nginx example](../../deploy/nginx.conf) to the domain, certificate paths and loopback listener. Forward every path, including `/_serverFn/`, and preserve the browser host and scheme. Keep OIDC callback query strings out of access logs at each proxy.
- Honor the application's cache headers. Hashed assets under `/assets/` are immutable. HTML, server functions and API responses can depend on the session. The Bun server accepts request bodies up to 512 KiB.

## Select an image

Use the Compose file from the [v0.3.0 release](https://github.com/match-with-us/website/releases/tag/v0.3.0) with its default image, `ghcr.io/match-with-us/website:v0.3.0`. The image supports Linux amd64 and arm64. After configuring the service files, run `docker compose pull`. For a digest pin, set `MATCH_IMAGE=ghcr.io/match-with-us/website@sha256:<digest>` in the repository-root `.env` before pulling.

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
| `listen` | Keep `127.0.0.1:8080` with the supplied proxy. Host networking makes this the host's listener. |
| `public_url` | Exact browser-facing HTTPS origin, with no path, query or fragment. The application uses it for write-origin checks and callbacks. |
| `development` | Keep `false` for production. This requires HTTPS origins and sets secure authentication cookies. |
| `MATCH_DATABASE_URL` | PostgreSQL URL for the dedicated database. The example's `sslmode=disable` targets host loopback. Use the database provider's verified TLS connection settings for remote services. |
| `MATCH_REDIS_URL` | URL of the session store, for example `redis://127.0.0.1:6379/0`. |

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

For a fresh database, continue to [startup](#start-and-verify). For an existing installation, save the deployed image digest or executable, its matching deployment files, configuration and secrets. The old and new migration commands differ. Review the [v0.2.x schedule change](../../README.md#upgrade-from-v02x) with API consumers.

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
| Health endpoint returns 503 | Check both host data services and the two connection URLs. |
| Login fails or writes return 403 | Compare the browser origin, `public_url`, registered callback and school key. Check issuer discovery from the app host. |

To hide a competition, substitute its ID for `UUID` in `docker compose exec app bun src/server/moderate.ts hide UUID`. Use `restore` in place of `hide` to remove the moderation flag. An author's independent withdrawal remains in effect.
