# ADR 0004. Interface components and language resources

Accepted for v0.1.1.

Use shadcn's Base UI Sera components for interaction and Tailwind utilities for page layout. Keep the project's theme tokens, self-hosted typefaces and Typeset typography. School, language and theme selectors use Select. The time-zone field uses a searchable Combobox and stores the IANA identifier.

Keep interface messages in typed i18next resources for English and Simplified Chinese. Use react-i18next to update the document and its accessible labels on language changes. Use Intl for formatting. Server-supplied bilingual display names follow the active language. Preserve the original language of user submissions.
