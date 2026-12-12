# 0013. Build, development services and host ports

Accepted for v0.3.1. This supersedes the unchanged proxy upstream in [ADR 0012](0012-compose-networking.md). The project bridge and external production data services remain in place.

The production Compose file publishes `127.0.0.1:27431` to container port 8080. The uncommon host port reduces collisions with other web applications. Set `MATCH_HTTP_PORT=8080` in the project environment to keep an existing proxy upstream.

Use host Bun for development, checks, API generation and the TanStack Start build. Run PostgreSQL, Valkey and Dex as the default local services with loopback ports. Give data services named volumes so stopping development preserves their contents. Explicit connection URLs can select existing development databases independently.

Build the application on the builder's native architecture with Bun. Bundle the server dependencies and CLI entry points as JavaScript and copy them, static assets and migrations into a Bun runtime for the target platform. This keeps build tools and platform-specific dependency trees out of the published image.

Use the versioned Playwright image directly for browser tests and their TypeScript checks. Mount the test sources read-only. A temporary volume carries the application image's Bun executable and the test dependencies across suites. Remove the volume and local test images after the run.
