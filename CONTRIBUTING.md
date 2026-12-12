# Contributing

Start with the [documentation index](docs/README.md) and update the relevant English plan or specification before changing code. Record durable decisions in `docs/adrs/`. Supersede an ADR with a new record once its version has been committed.

Use Bun with the checked-in lockfiles and Biome for formatting and linting. Follow the [development and verification guide](docs/guides/development.md#verification). Keep Playwright and its type checks in Docker and local reports in `artifacts/`. Include regenerated TypeScript definitions with API contract changes and a forward SQL migration with schema changes.

Keep Conventional Commits focused. For a SemVer release, update [CHANGELOG.md](CHANGELOG.md), the root, `api/` and `web/` package versions, [OpenAPI](api/openapi.yaml) and the default [Compose image tag](compose.yaml) together. The [release workflow](.github/workflows/ci.yaml) checks these against the Git tag.
