# AGENTS.md

Repository-wide rules for AI agents. Read `docs/README.md` before starting work.

## Documentation

- Write all documentation in English.
- At the start of each task, write or update the relevant plan or spec under `docs/` before changing code, and keep it current.
- Use `docs/README.md` as the documentation entry point.
- Record durable decisions as ADRs in `docs/adrs/`. ADRs may be revised while a version is in development; once that version is committed, they become immutable and can only be superseded by a new ADR.

## Git

- Follow Conventional Commits.
- Keep commits focused; do not mix unrelated changes.

## Versioning

- Follow SemVer.
- Update `CHANGELOG.md` for every version change.

## Code

- Write code that is readable for humans.
- Follow language and framework best practices and existing project conventions.

## Tooling

- Use Bun as the unified toolchain.
- Use Biome for formatting and linting.
