# 0008. One application for documents and JSON

Accepted for 0.3.0. Supersedes the runtime, interface and schedule decisions in releases 0.1 and 0.2.

TanStack Start owns file routes, SSR and the v1 API. Bun serves the built application. Vite handles development. Page loaders and JSON handlers call the same PostgreSQL queries and identity code. Every request has its own Query cache. The first document supplies page-specific projections and the React tree hydrates them. Personalized HTML is private. Hashed assets are immutable.

The viewer contains a public alias and completion status. Editing a profile also requires the university visibility preference. Only the security page needs the verified university identity. Public authorship shows a school by consent. OpenID Connect binds each browser transaction to a state cookie, PKCE and nonce. Valkey session records authorize requests and revocation. The session index supports listing.

Competition boundaries are required timestamp instants. A local date and time in the event zone maps to each instant. The end is exclusive. A legacy whole-day end maps to the following local midnight. Calendar days use Asia/Shanghai. The migration retains existing computed instants and indexes both ends of visible events. Author withdrawal and moderator hiding are independent. Facets combine with AND across dimensions and OR within a dimension. An empty selection matches nothing.

Components use square shadcn surfaces and semantic Tailwind tokens. The offset Card has a parallel hard shadow. Markdown is the source of record. Wide screens show source and preview, narrow screens load the rich editor on demand. External images appear as links. Unsupported blocks retain their original source.
