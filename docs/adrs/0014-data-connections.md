# 0014. Local sockets and stable bridge interfaces

Accepted for v0.3.2. Extends [ADR 0012](0012-compose-networking.md) and [ADR 0013](0013-build-and-development.md).

Keep the production bridge, automatic network allocation, TCP service URLs and host loopback port 27431 as defaults. An optional Compose override assigns a stable Linux interface name for deployments that filter host-bound traffic with UFW. Interface names must be unique on a host. PostgreSQL authentication still evaluates client addresses for TCP connections.

A Linux operator may independently choose a filesystem Unix domain socket for either data service. Mount only its containing directory, read-only, into the services that connect to it. PostgreSQL is needed by the application and migration. Only the application needs Valkey. Keep the non-root runtime user and grant a supplemental socket group when required. Authentication remains a separate check from filesystem access.

Use the PostgreSQL driver's native URL with a socket directory in the host parameter. Let the driver derive the socket filename from the port. The session store uses a unix URL with an absolute filename and optional username, password and database. Pass socket options explicitly to ioredis so an empty path cannot select TCP. Invalid socket URLs must fail without printing secrets. See the [operator guide](../guides/connections.md).
