# Engineering documentation

TanStack Start serves the React pages, v1 API and remote MCP endpoint. Bun runs the application, migration and moderation commands. PostgreSQL stores identities and competitions. Valkey or Redis stores sessions, sign-in transactions and OAuth grants.

## Start here

| Task | Guide |
| --- | --- |
| Save competitions, import notices or manage AI access | [Contributor help](guides/import.md) · [Enable remote MCP](guides/deployment.md#remote-mcp) |
| Run the app, import a development database or use SSH forwarding | [Development](guides/development.md) |
| Check a change, inspect browser reports or prepare a contribution | [Verification](guides/development.md#verification) · [Contributing](../CONTRIBUTING.md) |
| Install, upgrade, configure OIDC or restore a backup | [Deployment and recovery](guides/deployment.md) |
| Connect host data services | [Unix sockets](guides/connections.md#unix-sockets) · [TCP and UFW](guides/connections.md#tcp-and-ufw) |
| Check page behavior or API fields | [Interface](specs/interface.md) · [OpenAPI](../api/openapi.yaml) |
| Regenerate the bilingual web fonts | [Self-hosted fonts](guides/fonts.md) |

## Architecture decisions

- [0008 · TanStack Start, identity and scheduling](adrs/0008-start.md)
- [0009 · Landing page and member navigation](adrs/0009-navigation.md)
- [0010 · Preference menus and public footer](adrs/0010-shared-controls.md)
- [0011 · Markdown alerts and editor layout](adrs/0011-markdown.md)
- [0012 · Production bridge](adrs/0012-compose-networking.md), with the host port updated by [0013 · Build and development services](adrs/0013-build-and-development.md)
- [0014 · Local sockets and stable bridge interfaces](adrs/0014-data-connections.md)
- [0015 · Publication, scheduling and delegated entry](adrs/0015-competition-publication.md)

## Release history

See the [changelog](../CHANGELOG.md) for upgrade notes. The plans below describe the code and measurements at each release.

| Release | Plan and results |
| --- | --- |
| v0.4.0 | [Unpublished competitions, MCP, registration and hashtags](plans/competition-import.md) |
| v0.3.2 | [Data connections and documentation](plans/v0.3.2.md) |
| v0.3.1 | [Container networking, development and Chinese loading times](plans/v0.3.1.md) |
| v0.3.0 | [Full-stack migration, interface and browser benchmarks](plans/v0.3.0.md) |
