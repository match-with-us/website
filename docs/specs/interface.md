# Interface specification

## Routes and access

| URL | What the visitor sees |
| --- | --- |
| `/` | Public landing page for everyone. Members can open their dashboard from the header. |
| `/dashboard` | Personal agenda, with a switch to the global calendar. Requires a completed profile. |
| `/competition` | Public directory with shareable search and filters. Members see the workspace shell. |
| `/competition?scope=personal` | Competitions the member follows. |
| `/competition?scope=authored` | The member's own listings, including ended and withdrawn entries. |
| `/competition/<id>` | Visible competition details. The author can also inspect a hidden listing. |
| `/competition/new` and `/competition/<id>/edit` | Publication form for a member with a completed profile. Only the author can edit a listing. |
| `/login` | School sign-in with its own layout. |
| `/settings/profile`, `/settings/security`, `/settings/preferences` | Profile, sessions and display preferences. Older `/profile`, `/settings` and `/setting` links redirect to their matching section. |
| `/privacy` and `/terms` | Public policy documents. |
| `/forum` | Member placeholder. |

Opening a protected page as a guest starts sign-in with the local destination and query preserved. A member who needs to finish a profile returns to that destination after saving. Direct sign-in defaults to `/dashboard`. Signing out returns to `/`.

## Landing page

1. Search by title or organizer, follow a subject shortcut or inspect the public month calendar. The search form submits with Enter before hydration.
2. Browse up to four active or upcoming events. An empty feed links to ended competitions.
3. Choose an illustrated competition format to open a filtered directory.
4. Use the example of an early campus deadline to explain how to shortlist events, confirm registration dates with the organizer and check team availability.
5. Check eligibility, deadlines, file requirements and the submission receipt. Progress stays on this page and resets on request or departure.
6. Open a filtered list of maker contests for a robotics team or past modeling contests for a workshop. The third example links publishers to their own listings, preserving the destination through sign-in. Sites without sign-in offer upcoming events for a class bulletin.
7. Open FAQ answers independently, including while scripts are loading.
8. Share a notice. Members reach the editor directly, guests sign in first and installations without schools offer the archive.

The footer has Explore, Project, Community and Legal groups, in two columns on phones and four at wider widths. X and Discord have localized coming-soon text until configured. Remaining social links follow in configuration order.

## Navigation and controls

The workspace has five primary destinations. Desktop uses a collapsible sidebar and the toggle sits in the content header. Mobile uses a bottom navigation bar with the same destinations. The brand opens the public landing page. The member shell omits the public footer.

Only one link in the visible primary navigation carries `aria-current="page"` for a directory view. Global, following and authored scopes are siblings. Each has its own heading and document title. The member header holds the single publish action. Changing search, filters or pagination retains that scope. A reset clears its filters. Calendar scope is a separate choice within the dashboard and preserves each scope's selected month and day.

The public header and footer, sign-in header, workspace header and preferences page share the outlined controls. At narrow widths the footer and settings keep the controls available when their corresponding header hides them. The icon-only theme button cycles System → Light → Dark. The language button shows Tabler's `IconLanguage` and the current language. A radio menu marks the selection, closes after choosing and supports keyboard navigation and Escape. Both preferences survive a reload.

Use the square shadcn surfaces, semantic theme colors and Typeset typography. The calendar and checklist use the Card component's parallel offset shadow. Decorative artwork can use additional colors. Motion honors reduced-motion preferences.

## Initial rendering

The first response includes the localized landing page, search form and calendar. Preserve text entered before hydration. Load the Chinese heading font early for Simplified Chinese pages. Keep controls usable on the first interaction, including the checklist and preference menus. Browsers can skip layout and paint for off-screen sections until they approach the viewport. Returning from a member page must expose the entire landing page, including its final action.

## Competition details and editing

Directory result names and detail titles use the [theme heading family](../guides/fonts.md). The directory back link occupies its own line above the status. Show the event schedule in its own time zone. Calendar markers use Asia/Shanghai. Following an event adds the start and end to a member's calendar. The organizer manages registration.

The editor accepts two required local dates and times with seconds. Times start at midnight. The time zone menu shows IANA names with UTC offsets for the chosen start. The end must be later than the start and is exclusive. The API stores both as instants. Edits preserve unchanged instants, including an existing choice within a repeated local hour.

### Markdown notes

Drag the lower grip to change the editor height. In the wide layout, drag the divider to resize the source and preview panes. Each grip supports the corresponding arrow keys, Home and End. Full screen fills the current viewport and keeps the draft. Escape closes an open menu or link input first. On exit, focus returns to the full-screen button.

Use the alert menu or type a top-level quote with a marker on its own line. Supported markers are `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` and `[!CAUTION]`. For example, the following produces a tip with a bold deadline.

```md
> [!TIP]
> Register with your department by **Friday**.
```

In source mode, the menu wraps whole selected lines or inserts a new block after the current line. The narrow rich editor inserts an editable Markdown block and preserves existing markers. Changing layouts retains the draft. The preview and published article use the same renderer, localized labels, icons and link rules. Nested or unrecognized markers remain ordinary quotes.
