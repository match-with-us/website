# 0012. Production Compose networking

Accepted for the development of v0.3.1.

The previous deployment shared the Linux host network so the application could use PostgreSQL and Redis on host loopback. Sharing that network also gave both containers access to other host loopback listeners and put application port selection in the server configuration.

Use a project-specific bridge for the Bun application and the one-shot migration. Publish only the application port on the host's IPv4 loopback address. The host proxy keeps its existing upstream. Operators can change the host port independently of the container listener.

Both containers resolve `host.docker.internal` through Docker's `host-gateway`. This supports host-managed services that accept connections from the project network. Externally managed databases and caches retain their existing ownership, storage and backup procedures. Sites can also use private DNS endpoints reachable from the containers.

The change works with the v0.3.0 image and requires matching [deployment settings](../guides/deployment.md#move-from-host-networking). It has no schema or API changes.
