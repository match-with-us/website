# Contributing

Read [the specification and ADRs](docs/README.md) before changing a product decision. Repository documentation is in English. Start a change with its relevant specification update. Use focused Conventional Commits, follow SemVer, and update the changelog when changing versions.

Use Bun with the checked-in lockfiles. Build the frontend before running the Go document-rendering tests so they can exercise the generated views. Run the checks in [the development guide](README.md#build-and-verify) and update generated types after changing the OpenAPI contract. Keep development credentials in local configuration.
