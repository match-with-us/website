# ADR 0007. Preference controls and responsive Markdown editing

Accepted for v0.2.1. Supersedes the theme and language controls in ADR 0006.

Use the Base UI radio Dropdown Menu for language and an icon-only button for the system, light and dark theme cycle. The school field uses a Select positioned against the edges of its trigger. Shared controls have localized accessible names.

Competition notes remain Markdown across the database, API and editor. Use a shared command toolbar for the wide source-and-preview editor and the narrow Milkdown editor. Load rich editing on demand. Preserve unsupported Markdown in editable source blocks within the rich document. An untouched note retains its original source. Both preview and publication apply the existing GFM and link policies.
