# Design direction

[Back to the plan](../../plans/handover-review.md)

These are static Chinese light-theme studies with synthetic events and dates. The member workspace is the signed-in product. Moderation is a CLI operation. The sketches propose a new mark, navigation and page hierarchy. They do not change production or imply approval of a new visual identity.

## Landing page

[Desktop study](concept-landing.png) · [Phone study](concept-landing-mobile.png)

The existing serif headline and paper calendar are distinctive. The two sets of login and browse actions compete for attention. On a quiet day the largest interactive area reports an empty date. The next screen explains the problem before showing a competition.

![Landing page with a direct competition search and a monthly calendar](concept-landing.png)

- Put a native GET search under the headline. Discipline links map to the existing filters. Keep one visible campus login and a direct directory link even on a phone. An installation without issuers should emphasize browsing and explain sign-in availability.
- Use the selected day's start and end events. On a quiet day label the next upcoming event with its actual date. If there is no event in the available period, offer the directory and a next-month link. Never infer registration deadlines from competition dates.
- Show a short, sourced list below the hero. Limit the data to four summaries. Keep the response independent of a slow calendar. Use a bounded secondary read with a reserved fallback area, or defer the list if necessary. Apply the same visibility rules as the directory. Keep FAQ disclosures and legal links below. Move project links to the footer.
- Retain the editorial type and add a warm paper surface, deep olive ink, burnt orange and simple CSS geometry. Use small local font subsets for fixed headings, tabular numerals for dates and a consistent system CJK stack for all submitted content. No hero image or animation download is needed.

## Member workspace

[Desktop study](concept-workspace.png) · [Phone study](concept-workspace-mobile.png)

In the current desktop view two large calendars can show the same event twice. At 390 × 844 the first card starts around y=696 and falls behind the activity bar. The two scope labels, repeated section title and calendar strip use more vertical space than the day's information.

![Workspace with one agenda and a scope-aware month view](concept-workspace.png)

- Lead with the selected scope's chronological agenda. An event can legitimately appear at its start and end. Distinguish these with text and date. Use one month grid, preserving an independent date and month per scope. Selecting a day locates its events. A clear control restores the month overview. Show all-day dates literally and label Shanghai times for precise events.
- On phones show the agenda first and open the month on demand. Preserve focus, current date and scroll position on return. Empty follows should give a direct route to discovery and one or two public suggestions. Keep active events spanning the whole month reachable even when they have no endpoint that month.
- Promote following and authored lists using existing scope URLs, make publication directly accessible and demote the placeholder forum. Keep the forum URL and a secondary link. This proposes changing the four-destination mobile decision in ADR 0006. Compare four vs five destinations at 320 px and in English. Offer sign-out through the member shell even when onboarding is incomplete.

| Guest phone | Member phone |
| --- | --- |
| ![Phone search, month and first competition](concept-landing-mobile.png) | ![Phone agenda with month access and member navigation](concept-workspace-mobile.png) |

## Supporting pages and acceptance

- Directory filters push the first result to about y=678 at 390 px. Use a compact scope, count and filter summary above the first result. Open groups on demand, keep active filters removable and preserve a useful no-script form. Reserve space for loading feedback without blanking previous results.
- Keep the event title, source, organizer, official dates, time zone and actions together. Long links wrap. Scroll wide Markdown tables within the article. On the editor, group schedule and required fields early, keep a recovery textarea and distinguish saved, unsaved and conflicting changes.
- Use separate tokens for accent text, filled controls, focus and input boundaries. The current dark primary is too dim for small links. Test actual backgrounds in dark and light themes, including disabled and active states. Proposed design targets are 4.5 to 1 for normal text and 3 to 1 for meaningful control boundaries. Give frequent touch actions generous hit areas.
- Review Chinese and English at 320, 390, 768, 1024 and 1440 px, 200% zoom, keyboard-only use, touch, reduced motion and delayed JS. Include zero data, dense days, long bilingual titles and six-week months. Check that the bottom bar never obscures the focused control. The sketches cover only the four linked frames.
