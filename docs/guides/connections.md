# Connect PostgreSQL and the session store

The [production Compose file](../../compose.yaml) uses a project bridge and two TCP URLs by default. Choose the connection for **each service independently**. For example, a host PostgreSQL socket works alongside a managed Redis URL. The HTTP binding defaults to `127.0.0.1:27431` regardless of the data connections.

| Service location | Configuration |
| --- | --- |
| Remote or managed database | Use its private DNS name, credentials and verified TLS settings. Keep the base Compose file. |
| Same Linux host, filesystem socket available | [Mount the socket directory](#unix-sockets). This requires no new TCP listener or UFW rule for that service. |
| Same Linux host, private TCP listener | [Use the host gateway](#tcp-and-ufw). A stable interface name is optional. |

Run commands from the repository root after [creating the two deployment files](deployment.md#configure-the-application). The root `.env` controls Compose. Put application credentials in `deploy/matchwithus.env`. Percent-encode reserved characters in URL credentials, including `+` as `%2B`, `&` as `%26` and `#` as `%23`. Keep the actual password unchanged at the service.

## Unix sockets

The [PostgreSQL override](../../compose.postgres-socket.yaml) mounts the directory into both `migrate` and `app`. The [Valkey or Redis override](../../compose.redis-socket.yaml) mounts it only into `app`. These Linux bind mounts target the machine running the Docker daemon.

### 1. Locate the sockets

Check PostgreSQL on the host. Use the deployed cluster and port if several are installed.

```sh
sudo -u postgres psql -X -c 'SHOW unix_socket_directories' -c 'SHOW port' -c 'SHOW hba_file'
sudo ss -xl | grep -E 'PGSQL|valkey|redis'
```

Choose a dedicated directory containing a filesystem socket. For port 5432 the PostgreSQL filename is `.s.PGSQL.5432`. An abstract socket starting with `@` cannot be bind-mounted. The [PostgreSQL connection settings](https://www.postgresql.org/docs/18/runtime-config-connection.html) describe directory, ownership and permissions.

If the session store has no socket, configure one in its service configuration. For example, with a runtime directory owned by the service and a group restricted to authorized clients, use these [Valkey settings](https://github.com/valkey-io/valkey/blob/9.0/valkey.conf).

```conf
unixsocket /run/valkey/valkey.sock
unixsocketperm 770
```

Ensure the service manager creates the directory at boot. Keep authentication enabled and coordinate any required service restart. Preserve existing listeners used by other clients.

### 2. Configure access

PostgreSQL uses `local` records in `pg_hba.conf` for sockets. With a password-based application role, put this rule above a broader matching peer or reject rule. Replace both names with the actual database and role. Keep local administration rules intact.

```conf
local   matchwithus   matchwithus   scram-sha-256
```

The role needs a SCRAM password. Peer authentication uses the connecting OS identity, which can differ between the host and container. Check the first matching [authentication rule](https://www.postgresql.org/docs/18/auth-pg-hba-conf.html). For an HBA-only change, check for errors and then reload the target cluster.

```sh
sudo -u postgres psql -X -c 'SELECT line_number, error FROM pg_hba_file_rules WHERE error IS NOT NULL'
sudo -u postgres psql -X -c 'SELECT pg_reload_conf()'
```

The runtime user is `bun`. On Linux it needs directory traversal and socket write permission. Check the socket group and the parent directory where the socket lives.

```sh
stat -c '%n %a %u:%g' /run/postgresql /run/postgresql/.s.PGSQL.5432
stat -c '%n %a %u:%g' /run/valkey /run/valkey/valkey.sock
```

Use dedicated groups with the minimum access needed. The overrides support [supplemental groups](https://docs.docker.com/reference/compose-file/container-spec/#group_add) when the existing permissions require them. Use numeric GIDs visible inside the container. Rootless Docker and user namespace mappings can change the numbers.

### 3. Select the overrides

For both services, set the following in the repository-root `.env`. For one socket, remove the other override filename and its settings. Keep the base file first in the [Compose file list](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/).

```dotenv
COMPOSE_FILE=compose.yaml:compose.postgres-socket.yaml:compose.redis-socket.yaml
MATCH_PG_SOCKET_DIR=/run/postgresql
MATCH_REDIS_SOCKET_DIR=/run/valkey
# Uncomment only if needed and replace these example group IDs.
# MATCH_PG_SOCKET_GID=110
# MATCH_REDIS_SOCKET_GID=111
```

The two directory variables select **host paths**. The read-only mounts inside the containers always use `/run/postgresql` and `/run/valkey`. For Redis at `/run/redis/redis-server.sock`, set `MATCH_REDIS_SOCKET_DIR=/run/redis` and use `/run/valkey/redis-server.sock` in the URL.

Mount the containing directory so that a recreated socket is visible after a service restart. If the service replaces the directory itself, recreate the containers. Missing host directories fail at startup. Mount only dedicated runtime directories, keeping data directories, arbitrary host files and the Docker control socket outside the application.

### 4. Set the URLs

In `deploy/matchwithus.env`, update only the services that use sockets.

```dotenv
MATCH_DATABASE_URL=postgresql:///matchwithus?host=/run/postgresql&user=matchwithus&password=REPLACE_ME
MATCH_REDIS_URL=unix:///run/valkey/valkey.sock?password=REPLACE_ME&db=0
```

- **PostgreSQL** uses the standard `postgresql://` or `postgres://` scheme. The [driver](../../web/src/server/db.ts) uses the absolute `host` directory and appends the socket filename. Add `&port=5433` for `.s.PGSQL.5433`. The `unix://` scheme is reserved for the session store.
- **Valkey or Redis** uses the complete socket filename. For an ACL user, add `&username=matchwithus` alongside the password. The database defaults to 0. Preserve the existing database number to retain sessions. The path-only form `unix:///run/valkey/valkey.sock` remains valid when the service permits it.

In v0.3.1, Valkey socket URLs used only the path. From v0.3.2, credentials and `db` take effect and unknown or repeated parameters fail. Check existing URLs when upgrading.

## TCP and UFW

Both containers map `host.docker.internal` to Docker's [host gateway](https://docs.docker.com/reference/cli/dockerd/#configure-host-gateway-ip). The gateway is usually the default bridge's IPv4 address. The project bridge carries the incoming traffic. Its subnet can change independently.

### Optional stable interface

For a persistent UFW rule, enable the [named bridge override](../../compose.bridge.yaml) in the root `.env`. It keeps automatic IP allocation. If using a socket override too, append it to the same `COMPOSE_FILE` line.

```dotenv
COMPOSE_FILE=compose.yaml:compose.bridge.yaml
MATCH_BRIDGE_NAME=br-matchwithus
```

Choose a unique interface name of at most 15 bytes per deployment. The [Linux interface option](https://docs.docker.com/engine/network/drivers/bridge/) is separate from the Docker network name. On an existing deployment, schedule downtime and run `docker compose down` **with the previous settings** before changing the bridge. Keep the same Compose project name. This recreates the network on the next run.

Resolve the host address from the app. This creates the network and runs a lookup without applying migrations. Use the actual project name if customized.

```sh
docker compose run --rm --no-deps app -e 'console.log(await Bun.dns.lookup("host.docker.internal"))'
docker network inspect matchwithus_default --format '{{(index .IPAM.Config 0).Subnet}}'
ip -4 address show br-matchwithus
```

### Limit host access

The example assumes a gateway of `172.17.0.1`, a named project bridge and active UFW with default-deny incoming traffic. Substitute the actual address and ports. Apply rules only for the required TCP services.

```sh
sudo ufw status verbose
sudo ufw status numbered
sudo ufw allow in on br-matchwithus proto tcp to 172.17.0.1 port 5432 comment 'Match with Us PostgreSQL'
sudo ufw allow in on br-matchwithus proto tcp to 172.17.0.1 port 6379 comment 'Match with Us Valkey'
sudo ufw status numbered
```

These [UFW input rules](https://manpages.debian.org/unstable/ufw/ufw.8.en.html) apply to services on the host. Review existing rules for broader allowances or earlier denials. Every container attached to this bridge can attempt to connect. Restrict network membership and require service authentication. Docker-published container ports have [different firewall behavior](https://docs.docker.com/engine/network/packet-filtering-firewalls/).

For PostgreSQL on the host, locate the active files with `sudo -u postgres psql -X -c 'SHOW config_file' -c 'SHOW hba_file'`. Add the private gateway to existing listeners in `postgresql.conf`. This example keeps loopback available.

```ini
listen_addresses = 'localhost,172.17.0.1'
```

PostgreSQL authenticates TCP by source address. It cannot match a Linux bridge name. Prefer a narrow project subnet for independent database filtering. For example, if Docker reports `172.18.0.0/16`, use the following in `pg_hba.conf` and recheck the subnet after network changes.

```conf
host   matchwithus   matchwithus   172.18.0.0/16   scram-sha-256
```

If the subnet must remain dynamic and UFW enforces the interface boundary, an alternative is `host matchwithus matchwithus samenet scram-sha-256`. [PostgreSQL's samenet](https://www.postgresql.org/docs/18/auth-pg-hba-conf.html) includes **all directly connected subnets**, including other bridges and the LAN. Use this broader rule only after checking that other interfaces cannot reach the listener.

Changing `listen_addresses` requires a PostgreSQL restart. Coordinate downtime and ensure the host gateway exists when PostgreSQL starts, including after a reboot. Bind the session store to its required private addresses and check the actual listeners with `sudo ss -lntp`. Keep both ports off public interfaces.

Use the TCP URLs in the [environment template](../../deploy/matchwithus.env.example). Host loopback inside a container reaches only that container.

## Verify and recover

Check the resolved configuration without printing credentials. For sockets, run only the applicable checks. Replace the filenames if customized.

```sh
docker compose config --quiet
docker compose run --rm --no-deps migrate -e 'console.log(process.getgroups(), (await import("node:fs")).statSync("/run/postgresql/.s.PGSQL.5432").isSocket())'
docker compose run --rm --no-deps app -e 'console.log(process.getgroups(), (await import("node:fs")).statSync("/run/valkey/valkey.sock").isSocket())'
```

A true result confirms the mount. [Start the services](deployment.md#start-and-verify) and check migration exit status and `/healthz`. The health probe executes a SQL query and a session-store ping. Verify sign-in and logout to exercise writes. For a socket-only database, `pg_stat_activity.client_addr` is null on the application's PostgreSQL connections.

If access fails, inspect the service path, directory traversal, socket group, host security policy and credentials. To return to TCP, restore the prior URLs, remove the corresponding override from `COMPOSE_FILE` and recreate the application and migration with the previous services available. Reverting a bridge name also requires recreating the network. Remove obsolete UFW rules after verifying the replacement path.
