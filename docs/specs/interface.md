# Interface specification

## Routes and access

| URL | What the visitor sees |
| --- | --- |
| `/` | Public landing page for everyone. Members can open their dashboard from the header. |
| `/dashboard` | Personal agenda, with a switch to the global calendar. Requires a completed profile. |
| `/competition` | Public directory with shareable search and filters. Members see the workspace shell. |
| `/competition?scope=personal` | Competitions the member follows. |
| `/competition?scope=authored` | The member's own listings, including unpublished, ended and moderated entries. Use `published=false` for private work. |
| `/competition/<id>` | Visible competition details. The author can also inspect a hidden listing. |
| `/competition/new` and `/competition/<id>/edit` | Publication form for a member with a completed profile. Only the author can edit a listing. |
| `/connect?request=…` | Browser-bound consent for a registered MCP client. Requires sign-in and a complete profile. |
| `/login` | School sign-in with its own layout. |
| `/settings/profile`, `/settings/security`, `/settings/preferences` | Profile, sessions, assistant grants and display preferences. Both `/profile` and `/settings` redirect to Profile. The singular `/setting` redirects to Security. |
| `/privacy` and `/terms` | Public policy documents. |
| `/forum` | Member placeholder. |

The [page loader](../../web/src/server/pages.ts) protects the dashboard, personal and authored lists, publication forms, settings and forum. Guests go to sign-in with the local destination and query preserved. Members with incomplete profiles go to Profile and return to the destination after saving. Direct sign-in defaults to `/dashboard`. Signing out returns to `/`.

## Landing page

The two-line hero headline uses no punctuation in either language.

1. Search by title, summary or organizer, follow a subject shortcut or inspect the public month calendar. The search form submits with Enter before hydration.
2. Browse up to four active or upcoming events. An empty feed links to ended competitions.
3. Choose an illustrated competition format to open a filtered directory.
4. Use the example of an early campus deadline to explain how to shortlist events, confirm registration dates with the organizer and check team availability.
5. Check eligibility, deadlines, file requirements and the submission receipt. Progress stays on this page and resets on request or departure.
6. Open a filtered list of maker contests for a robotics team or past modeling contests for a workshop. The third example links publishers to their own listings, preserving the destination through sign-in. Sites without sign-in offer upcoming events for a class bulletin.
7. Open FAQ answers independently, including while scripts are loading.
8. Share a notice. Members reach the editor directly, guests sign in first and installations without schools offer the archive.

The footer has Explore, Project, Community and Legal groups, in two columns on phones and four at wider widths. X and Discord have localized coming-soon text until configured. Remaining social links follow in configuration order.

## Localized copy and verification

Keep the Chinese and English landing pages aligned on how to filter events, check deadlines and share notices. Name message keys for their purpose in the interface. Keep the same keys and interpolation parameters across locales. Review the [font subsets](../guides/fonts.md) whenever the set of displayed characters changes.

Language switching must update the document language and visible content together. Reloading preserves the choice, and switching back restores the original heading. Test these transitions independently of the wording of the headline. For controls and localized status messages, use the locale catalogs for accessible names and verify the resulting action or state. Check catalog keys, interpolation parameters and plural selection separately.

## Navigation and controls

The workspace has five primary destinations. Desktop uses a collapsible sidebar with the toggle in the content header. Mobile uses a bottom navigation bar with the same destinations. The brand opens the public landing page. The member shell omits the public footer. Members with a complete profile see a single publish action in the header outside the publication forms.

Only one link in the visible primary navigation carries `aria-current="page"` for a directory view. Global, following and authored scopes are siblings. Each has its own heading and document title. The dashboard tracks the selected calendar month and day separately for personal and global views.

The public header and footer, sign-in header, workspace header and preferences page share the [outlined controls](../../web/src/components/PreferencesControls.tsx). On phones the public footer, sign-in header and Preferences page keep the controls available. The icon-only theme button cycles System → Light → Dark. The language button shows Tabler's `IconLanguage` and the current language. A radio menu marks the selection, closes after choosing and supports keyboard navigation and Escape. Cookies preserve both settings on reload. Open tabs also synchronize changes when local storage is available.

Use the square shadcn surfaces, semantic theme colors and Typeset typography. The calendar and checklist use the Card component's parallel offset shadow. Decorative artwork can use additional colors. Motion honors reduced-motion preferences.

## Initial rendering

The first response includes the localized landing page, search form and calendar grid. The landing page and dashboard fetch schedules and lists in parallel, with a shared 250 ms budget for optional data. The browser requests any missing results. A saved language takes precedence over the browser language, with English as the fallback. Simplified Chinese pages preload the [Chinese heading font](../guides/fonts.md).

Preserve search text and focus during hydration. Keep controls usable on the first interaction, including the checklist and preference menus. Browsers can skip layout and paint for off-screen sections until they approach the viewport. Returning from a member page must expose the entire landing page, including its final action.

## Directory

The [directory](../../web/src/pages/Directory.tsx) preserves scope when searching, filtering, resetting or paging. Search and filter changes return to the first page. Reset removes the query and filters. The public and following lists initially include competitions that are upcoming, open for registration or ongoing. The author's list includes all statuses by default.

The [server](../../web/src/server/competitions.ts) matches search text case-insensitively. Results must match at least one selected tag in each filtered category. Each page holds up to 20 results. The author's unpublished entries come first by last edit. Published results order ongoing events by end, open registrations by cutoff, upcoming competitions by next boundary and ended events by most recent end.

The standard subject and type dictionaries stay independent of optional hashtags. Type a prefix to request up to ten suggestions from visible listings. The editor accepts up to ten hashtags of 40 characters each. Matching uses normalized case-insensitive keys. Clicking a hashtag opens a filtered directory including past events. A hashtag does not change follows.

## Competition details and editing

Directory result names and detail titles use the [theme heading family](../guides/fonts.md). The directory back link occupies its own line above the status. Show the event schedule in its own time zone. Calendar markers use Asia/Shanghai. Following a visible event adds each known registration and competition boundary to the member's calendar. The organizer manages registration.

The [competition editor](../../web/src/pages/CompetitionForm.tsx) can save partial unpublished entries. A publish action requires a title, summary, organizer, discipline and competition type. Sources are optional and each has a URL, a text label or both. The API preserves the ID and follows across publication changes. Creation retries use one UUID. Edits, publication changes and deletion use the last revision to detect stale writes.

Only the owner can read an unpublished entry. The author can unpublish a competition at any time, then permanently delete it after confirmation. Deletion also removes followers' saved relationships. An unpublished or moderated listing stays out of public views, search, suggestions and calendars. Moderation remains independent of the publication flag.

### Registration and competition times

Known boundaries use local dates and times with seconds. Each time starts at midnight. Each supplied end must follow its start and is exclusive. The [time conversion](../../web/src/lib/time.ts) rejects skipped or repeated local times and preserves unchanged instants. Show times in the organizer's named zone and calendar days in Asia/Shanghai.

A full competition window with a complete or absent registration window enables automatic status. Otherwise publishing requires one of the four author-selected fallback values. Apply the first matching rule.

1. A known competition end has passed, so the competition has ended.
2. The competition window is active, so the competition is ongoing.
3. The registration window is active, so registration is open.
4. An author selected registration open but the cutoff passed, so the competition is upcoming.
5. Use the author's fallback when present. Otherwise a future competition is upcoming. A private entry without enough information can have no status.

The detail page, dashboard, directory, filters and calendar use the same instants. A school-specific administrative deadline belongs in labeled public notes.

### AI import

The [import guide](../guides/import.md) covers setup and review. The site supplies the configured MCP URL and a prompt without credentials. After consent an assistant can create one to ten unpublished competitions per call. The server returns distinct owner-only edit links. The editor shows private review information and possible public matches. Publishing clears the private review field. Revoke further access from Security.

### Markdown notes

Drag the lower grip to change the editor height. In the wide layout, drag the divider to resize the source and preview panes. Each grip supports the corresponding arrow keys, Home and End. Full screen fills the current viewport and preserves unsaved edits. Escape closes an open menu or link input first. On exit, focus returns to the full-screen button.

Use the alert menu or type a top-level quote with a marker on its own line. Supported markers are `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` and `[!CAUTION]`. For example, the following produces a tip with a bold deadline.

```md
> [!TIP]
> Register with your department by **Friday**.
```

In source mode, the menu wraps whole selected lines or inserts a new block after the current line. The narrow rich editor inserts an editable Markdown block and preserves existing markers. Changing layouts preserves unsaved edits. If the rich editor fails to load, source editing stays available.

The preview and published article share the [Markdown renderer](../../web/src/components/Article.tsx), localized labels, icons and link rules. Nested or unrecognized markers remain ordinary quotes. External images become links labeled with the destination host.
