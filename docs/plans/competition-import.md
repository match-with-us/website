# v0.4.0 · Unpublished competitions and AI import

## Scope

Students and clubs can use the existing form or connect their own agent through [remote MCP](https://modelcontextprotocol.io/specification/latest/basic/transports). Both paths write competitions in PostgreSQL. The publication flag and the event's calendar status are independent. See [ADR 0015](../adrs/0015-competition-publication.md) and the [contributor guide](../guides/import.md).

| Approach evaluated | Outcome |
| --- | --- |
| Remote MCP | Selected for structured delivery, delegated access and multi-entry imports |
| Site-hosted AI | Deferred because the operator would provide inference, crawling and document processing |
| Data embedded in links | Deferred because the client may truncate the payload. A Chinese sample with three dates and two links grew from 1,244 encoded characters at 60 summary characters to 5,204 at 500 |

## Implementation

1. Migrate existing listings in place. Preserve IDs, authors, instants, follows and moderation. Map withdrawals to unpublished. Save partial information, validate on publication and allow owners to delete unpublished competitions, including previously public ones.
2. Add an optional registration window, optional event times, an author-selected status when dates are incomplete and a shared SQL calculation for all four statuses. Show known dates on both calendars. Keep school-specific deadlines in school-labeled public notes.
3. Preserve the subject and type catalog. Group independent rounds and regions using optional hashtags with public suggestions, links and directory filtering. Keep follows per competition.
4. Add a remote endpoint and revocable OAuth grants. Only offer tools to read requirements and create unpublished competitions. Return authenticated edit links, never account credentials. Let the user inspect private review notes, correct missing information and publish each entry separately.
5. Update bilingual guidance, fonts, OpenAPI, deployment, upgrade and recovery instructions. Recheck the existing page budgets and keep MCP dependencies on the server.

## Acceptance

- Test with separate author, follower and anonymous sessions. Private records and their hashtags must stay out of public HTML, APIs, search and both calendars. Unpublishing preserves follows. Deletion removes them. A delayed retry must never recreate deleted content.
- Use one synthetic notice containing three rounds and a shared tag. Save all three in one request. Publish the first, remove the second and keep the final private. Check that the public directory returns only the first. Include missing dates, overlapping windows, timezone boundaries, citations without URLs and absent sources.
- Use the [NUAA notice](https://aao.nuaa.edu.cn/2025/0616/c8222a377867/page.htm) and [Anhui Medical University notice](https://jwc.ahmu.edu.cn/2025/0715/c7368a187597/page.htm) as examples of different campus deadlines for the same national event. Check the school labels and exclude local deadlines from registration times. Test a blocked article by supplying a screenshot to a capable client.
- Exercise discovery, dynamic registration, consent, PKCE, token rotation, tool discovery, batch retries, owner review and revocation in isolation. Keep external AI answers out of CI. Test client-specific browsing and image extraction separately with consented public material.
- Run [verification](../guides/development.md#verification) and rehearse the database migration on a copy before deployment. Check both the desktop and mobile workflows in the Docker browser suite.
