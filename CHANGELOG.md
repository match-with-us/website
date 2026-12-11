# Changelog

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
