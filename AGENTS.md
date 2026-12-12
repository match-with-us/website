# Repository instructions

- Read `docs/README.md` first. Write or update the relevant English plan or specification under `docs/` before changing code and keep it current.
- Write documentation in English. Record durable decisions in `docs/adrs/`. Revise ADRs during development. Once their version is committed, supersede them with a new ADR.
- Use Bun for project commands and Biome for formatting and linting.
- Keep Conventional Commits focused. Follow SemVer and update `CHANGELOG.md` for each version change.
- Run Playwright and its type checks in Docker. Keep local validation output under the ignored `artifacts/` directory.
