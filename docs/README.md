# Engineering documentation

TanStack Start serves the React interface and v1 API. Bun runs the production server and database tasks.

## Work on the application

- [Development](guides/development.md) covers local services, SSH forwarding, the source tree, checks and Docker browser reports.
- [Deployment and recovery](guides/deployment.md) covers image selection, OIDC, backups, migrations, verification and rollback.
- [Self-hosted fonts](guides/fonts.md) covers the core subsets and system fallbacks.

## Understand the behavior

- [v0.3.1 development, deployment and loading results](plans/v0.3.1.md)
- [v0.3.0 implementation and performance results](plans/v0.3.0.md)
- [Interface specification](specs/interface.md)
- [OpenAPI contract](../api/openapi.yaml)
- [ADR 0008 · TanStack Start, identity and scheduling](adrs/0008-start.md)
- [ADR 0009 · Public landing page and member navigation](adrs/0009-navigation.md)
- [ADR 0010 · Shared menus and public footer](adrs/0010-shared-controls.md)
- [ADR 0011 · Markdown alerts and editor layout](adrs/0011-markdown.md)
- [ADR 0012 · Production Compose networking](adrs/0012-compose-networking.md)
- [ADR 0013 · Build, development services and host ports](adrs/0013-build-and-development.md)

The [v0.2.1 handover review](plans/handover-review.md) records the earlier architecture, measurements and design concepts at commit `5fa816a`.
