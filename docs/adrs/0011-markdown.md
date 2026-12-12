# 0011. Markdown alerts and editor layout

Accepted for the development of 0.3.0.

Competition notes move between a Markdown source editor, a narrow rich editor and a public document. Store the original Markdown string in the existing notes field. A separate alert format in the database would require translation at each boundary.

Recognize a short list of alert markers in [top-level blockquotes](../../web/src/components/markdown/alerts.ts). Inspect the original line so an escaped marker stays literal. Transform the parsed tree for both the preview and public [article](../../web/src/components/Article.tsx). This keeps emphasis, links and lists in the existing Markdown pipeline with raw HTML disabled.

In the rich editor, preserve alerts using the existing editable source block. Authors can change the marker and body directly. This avoids losing the marker when serializing a rich blockquote. The source editor and the public article show the styled result.

Expand the same editor in place when entering full screen. Keeping its controls and input mounted preserves selection and undo history within a layout. When available width crosses the layout breakpoint, hand the current Markdown string to the other editor. Undo history belongs to each editor instance. Sizing resets on remount.

See the [interface specification](../specs/interface.md#markdown-notes) for authoring behavior.
