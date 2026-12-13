# Changelog

## 0.4.0

[Release notes](https://github.com/match-with-us/website/releases/tag/v0.4.0) · 2026-12-13

- [Import notices with an external assistant](docs/guides/import.md) over remote MCP. Authorize creation through the website, review up to ten independent competitions per submission and revoke access from Security.
- Save incomplete competitions privately. Unpublish and republish under the same URL while retaining follows. Authors can permanently delete any unpublished competition and its follows.
- Add registration times and a fourth calendar status. When dates are incomplete the author can select the current status. Public sources are optional and can be text citations.
- Reuse custom hashtags across independent rounds, with suggestions and shareable filters alongside existing disciplines and types.
- **Upgrade required.** [Migration 00003](web/migrations/00003_publication.sql) converts previously withdrawn entries to unpublished. API consumers must handle missing time boundaries, optional sources, new calendar kinds and the registration status. [Back up before upgrading](docs/guides/deployment.md#prepare-an-upgrade).

## 0.3.2

[Release notes](https://github.com/match-with-us/website/releases/tag/v0.3.2) · 2026-12-13

- Connect PostgreSQL and Valkey or Redis over [Unix sockets](docs/guides/connections.md#unix-sockets) independently. TCP remains the default. The application and migration share the PostgreSQL mount. Only the application mounts the session-store directory.
- Honor `username`, `password` and `db` on Valkey socket URLs. Check existing query parameters before upgrading. Invalid parameters now fail instead of being ignored.
- Add an optional [named bridge for UFW](docs/guides/connections.md#tcp-and-ufw) with automatic subnet allocation.
- Reorganize the guides and bring the OpenAPI descriptions, filters, input constraints and generated types into line with the current handlers. No schema migration or HTTP route change is required from v0.3.1.

## 0.3.1

[Release notes](https://github.com/match-with-us/website/releases/tag/v0.3.1) · 2026-12-13

- Run the application and migration on a project-specific Docker bridge. Publish only the application on `127.0.0.1:27431` by default. [Update the listener and data service URLs](docs/guides/deployment.md#move-from-host-networking) when upgrading from host networking.
- Run development on host Bun with Compose-managed PostgreSQL, Valkey and Dex. The [data transfer guide](docs/guides/development.md#import-a-previous-local-database) covers older local installations.
- Bundle server dependencies for a smaller production image. Run browser checks directly in the official Playwright image and clean up temporary application images.
- Move static compression into the build, reuse date formatters and translations, isolate calendar updates and reduce off-screen layout work.
- Track input, font and search timings separately for Chinese and English on desktop and mobile.

## 0.3.0

[Release notes](https://github.com/match-with-us/website/releases/tag/v0.3.0) · 2026-12-12

**Breaking change.** The v1 API requires `start.at` and `end.at` with time zone offsets. The database migration removes the old date-only fields. Stop writes and take a restorable backup before upgrading. See the [upgrade guide](README.md#upgrade-from-v02x).

- Replace the Go renderer and API with TanStack Start, Bun and a Compose deployment.
- Rebuild the bilingual landing page and agenda, bound font downloads and preserve search during hydration.
- Store competition times as instants. Replace date-only input with required local times defaulting to midnight.
- Add revision checks and retry protection for publishing, reduce private profile data and fix session revocation.
- Keep the public landing page at `/` and the member agenda at `/dashboard`. Highlight a single directory scope across sidebar and mobile navigation.
- Restore shared language and time zone menus, community placeholders and spacing above the competition status.
- Add illustrated format shortcuts, a team checklist and motion that respects reduced-motion preferences.
- Explain early registration deadlines and link common team and organizer tasks to filtered views.
- Restore the Slab heading family for directory results and competition details.
- Add full-screen Markdown editing, resizable panes and five localized GitHub-style alert blocks.
- Share test images between the production and development browser suites and check generated routes during the production image build.

## [0.2.1](https://github.com/match-with-us/website/releases/tag/v0.2.1) — 2026-12-11

- Use an outlined language menu and an icon-only theme switch throughout the interface. Align the university menu with its field and the browse action with the sign-in button.
- Restore the landing grid gradient and tilted calendar backing. Group the public footer into four categories with configurable community destinations.
- Move the desktop sidebar toggle to the top of the member content column.
- Edit competition notes in a shared Markdown card with desktop source and preview, mobile rich editing, formatting tools, GFM tasks and table controls. Preserve unsupported fragments as editable Markdown.

## [0.2.0](https://github.com/match-with-us/website/releases/tag/v0.2.0) — 2026-12-11

- Serve bilingual page content, competition articles and authorized first-page data from the Go application. Populate public calendar markers independently and return document-level error statuses.
- Share responsive event cards, full-width calendars, localized schedule fields, article typography and preference controls across their entry points.
- Add a four-destination mobile activity bar, collapsible desktop sidebar and combined member settings with compatible profile and security links.
- Restore the compact calendar, editorial landing details and independent FAQ expansion. Group public footer links and retain a separate school sign-in layout.
- Keep first-visit font transfers within the 600 KiB budget in both languages by including the reviewed interface text in the self-hosted font subsets.
- Quietly restart expired or cancelled school sign-ins. Request online identity scopes and preserve verified return destinations.

## [0.1.1](https://github.com/match-with-us/website/releases/tag/v0.1.1) — 2026-12-11

- Use the Sera interface components across the directory, including keyboard-accessible selectors, a searchable time-zone picker and a dedicated sign-in layout.
- Switch between English and Simplified Chinese through typed i18next resources, including calendar controls, form validation and sign-in recovery.
- Complete university sign-in through an SSH tunnel from either loopback address and in concurrent browser tabs. Existing sessions remain valid. A sign-in started before upgrading may need to be restarted.
- Reduce first-load transfers with interface font subsets, direct icon and locale imports, shared session prefetch and compression of Vite development assets.
- Restore the original ADR, guide and version plan directories.

## [0.1.0](https://github.com/match-with-us/website/releases/tag/v0.1.0) — 2026-12-11

- Discover, search, filter and share sourced competitions in Chinese and English.
- Sign in through a configured university OIDC provider, manage public profile visibility and revoke sessions.
- Publish competitions with split Markdown preview, follow them and browse personal and global calendars.
- Run the Go application as a standalone binary or container with PostgreSQL and Redis-compatible storage.
