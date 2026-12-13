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

## Local verification

- Exercised the upgrade on an isolated PostgreSQL schema with an earlier withdrawn entry and a daylight-saving transition. Tested a three-round batch with one published, one deleted and one private entry. The public hashtag query returned only the published round. Replaying the deleted batch returned a conflict.
- Used the TypeScript MCP SDK against the local service for authorization, token refresh, tool discovery and a two-entry import. Docker browser tests covered consent through Dex, author review, publication, deletion and revocation. Testing in hosted clients and assessing the quality of extraction from real notices remain separate manual checks.
- Timed 12 runs against 50,000 synthetic competitions with 100 follows. Concurrent reads for a public month and the two dashboard lists had a median of 12.4 ms. Reading the first public directory page took 16.1 ms at the median. These local query timings exclude HTTP, rendering and external assistants.

The [Docker performance suite](../../tests/e2e/performance.ts) measured the local production build in Chromium. Each row shows medians of five cold loads. Input includes clicking and filling the search field. Results measure the separate interval from search submission to the first visible match.

| Device and language | First contentful paint | Input | Results |
| --- | ---: | ---: | ---: |
| Desktop, Chinese | 116 ms | 130 ms | 81 ms |
| Desktop, English | 76 ms | 207 ms | 88 ms |
| Simulated mobile, Chinese | 312 ms | 341 ms | 201 ms |
| Simulated mobile, English | 252 ms | 321 ms | 201 ms |
