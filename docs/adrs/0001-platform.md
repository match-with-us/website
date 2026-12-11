# ADR 0001. Runtime and rendering

Accepted for v0.1.0.

Use TanStack Start in SPA mode and embed the build in the Go application. Fiber serves the API, asset files and deep links. The public competition route queries current visibility and inserts escaped, competition-specific share metadata before sending HTML. Share clients can inspect new publications on the first HTTP request. Only the Go process runs in production.

Bun and Biome are the frontend toolchain. PostgreSQL 18, pgx and sqlc own durable entities and queries. Goose migrations ship in the binary. Redis-compatible TTL operations use Valkey in development. Compose and systemd share the same binary, configuration schema, TLS termination model and explicit migration command.
