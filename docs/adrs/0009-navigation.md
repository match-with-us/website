# 0009. Public landing page and member navigation

Accepted for the development of 0.3.0. Extends [ADR 0008](0008-start.md).

Sharing the root route between a public page and an agenda made a bookmark change meaning after sign-in. Links to the landing page's FAQ and calendar could land on a different document. The route also imported both page implementations.

Give each page its own Start file route. The root always renders the landing page with its public calendar and footer. The protected `/dashboard` route loads the member agenda and personal calendar. The brand links to the root in both shells. New sign-ins default to the dashboard. A validated explicit return path takes precedence and survives profile setup.

Keep directory scope in the URL so a filter, a bookmark and browser history describe the same list. The desktop sidebar and mobile activity bar share one destination map. Router links match the path and query exactly. The workspace uses the scope to keep the appropriate item current when extra filters are present. This prevents the unfiltered directory link from claiming every scoped URL.

The [navigation test](../../tests/e2e/navigation.spec.ts) exercises both shells and verifies a single current destination through clicks, a search and history navigation.
