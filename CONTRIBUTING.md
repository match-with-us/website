# Contributing

Start with the [engineering documentation](docs/README.md) and update the relevant English plan or specification before changing code. Record architecture decisions in `docs/adrs/`.

Use Bun with the checked-in lockfiles and Biome for formatting and linting. Run the [build and verification commands](README.md#build-and-verify). Include regenerated TypeScript definitions with API contract changes and a forward SQL migration with schema changes.

Keep Conventional Commits focused. Follow SemVer and update [CHANGELOG.md](CHANGELOG.md) whenever the version changes.
