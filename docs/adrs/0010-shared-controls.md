# 0010. Shared menus and public footer

Accepted for the development of 0.3.0. Extends [ADR 0008](0008-start.md) and carries forward the selector and footer decisions reviewed in [v0.2.1](https://github.com/match-with-us/website/tree/v0.2.1/docs).

The first Start implementation replaced the language menu with an invisible native select, used different trigger content by location and hid the community column when no URLs were configured. Those changes lost the keyboard behavior and visual consistency established by the earlier interface review.

Use one [preference control](../../web/src/components/PreferencesControls.tsx) wherever the application presents theme and language choices. Use the Sera shadcn primitives backed by Base UI. Language and event time zone share a single-selection [Dropdown Menu](../../web/src/components/ui/dropdown-menu.tsx). The school form uses a field-aligned Select. The browser handles date and time input.

Merge configured community destinations into two default footer entries by case-insensitive label. Apply that projection to page data only. The site API continues to return configured URLs. This keeps the public layout stable without inventing destinations for clients.

See the [interface specification](../specs/interface.md) for interaction and responsive behavior.
