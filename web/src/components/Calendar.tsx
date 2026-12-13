import { parseDate } from "@internationalized/date";
import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type CalendarEvent, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone, dateFormatter, localDay } from "@/lib/time";
import { AppLink, ErrorNotice } from "./common";
import { Button } from "./ui/button";
import { MonthGrid } from "./ui/calendar";
import { Card } from "./ui/card";

type Scope = "global" | "personal";
type Choice = { day: string; selected: boolean };

export function useCalendar(initialToday: string, scope: Scope = "global") {
  const [today, setToday] = useState(initialToday);
  const [choices, setChoices] = useState<Partial<Record<Scope, Choice>>>({});
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      const day = localDay(new Date());
      setToday(day);
      clearTimeout(timer);
      const midnight = parseDate(day).add({ days: 1 }).toDate(calendarZone);
      timer = setTimeout(refresh, midnight.getTime() - Date.now() + 100);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const choice = choices[scope];
  const focusDay = choice?.day ?? today;
  const month = focusDay.slice(0, 7);
  const query = useResource<CalendarEvent[]>(`/calendar?month=${month}&scope=${scope}`, true);
  const byDay = useMemo(() => {
    const groups = new Map<string, CalendarEvent[]>();
    for (const event of query.data ?? []) {
      const items = groups.get(event.day);
      if (items) items.push(event);
      else groups.set(event.day, [event]);
    }
    return groups;
  }, [query.data]);
  const change = useCallback(
    (day: string, selected: boolean) => {
      setChoices((previous) => {
        const current = previous[scope];
        if (current?.day === day && current.selected === selected) return previous;
        return { ...previous, [scope]: { day, selected } };
      });
    },
    [scope],
  );
  return { today, focusDay, selected: choice?.selected, change, month, query, byDay };
}
export type CalendarState = ReturnType<typeof useCalendar>;

export function EventMoment({ event }: { event: CalendarEvent }) {
  const { t, lang } = useLocale();
  return (
    <>
      {t(event.kind === "start" ? "calendar.starts" : "calendar.ends")} ·{" "}
      {dateFormatter(lang, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: calendarZone,
      }).format(new Date(event.time))}{" "}
      {t("calendar.zone")}
    </>
  );
}

export function CalendarFeedback({ query }: { query: CalendarState["query"] }) {
  const { t } = useLocale();
  if (query.error && !query.data)
    return (
      <div className="flex flex-wrap gap-2">
        <ErrorNotice error={query.error} />
        <Button variant="outline" onClick={() => void query.refetch()}>
          {t("common.retryAction")}
        </Button>
      </div>
    );
  if (query.isPending) return <p role="status">{t("calendar.loading")}</p>;
  return null;
}

function DayPreview({ calendar }: { calendar: CalendarState }) {
  const { t } = useLocale();
  const { focusDay, query, byDay, change } = calendar;
  const day = byDay.has(focusDay)
    ? focusDay
    : query.data?.find((event) => event.day > focusDay)?.day;
  if (!query.data) return <CalendarFeedback query={query} />;
  if (!day)
    return (
      <div className="flex min-h-10 items-center justify-between gap-2">
        <AppLink
          href="/competition"
          className="inline-flex items-center gap-1 text-sm text-link hover:underline"
        >
          {t("account.browseCompetitions")} <IconArrowUpRight size={16} aria-hidden="true" />
        </AppLink>
        <button
          type="button"
          className="shrink-0 cursor-pointer py-2 text-xs text-muted-foreground hover:underline"
          onClick={() =>
            change(parseDate(focusDay).set({ day: 1 }).add({ months: 1 }).toString(), false)
          }
        >
          {t("calendar.viewNextMonth")}
        </button>
      </div>
    );
  return (
    <div className="max-h-32 divide-y overflow-y-auto">
      {byDay.get(day)?.map((event) => (
        <AppLink
          key={event.competitionId + event.kind}
          href={`/competition/${event.competitionId}`}
          className="group flex min-h-11 items-center gap-3 py-1 focus-visible:-outline-offset-2"
        >
          <time
            className="shrink-0 font-serif text-base font-semibold tabular-nums text-link"
            dateTime={day}
          >
            {day.slice(5).replace("-", " / ")}
          </time>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-content font-medium group-hover:underline">
              {event.title}
            </span>
            <span className="block text-xs text-muted-foreground">
              {focusDay !== day && <>{t("calendar.upNext")} · </>}
              <EventMoment event={event} />
            </span>
          </span>
          <IconArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
        </AppLink>
      ))}
    </div>
  );
}

function markInteractive(node: HTMLElement | null) {
  if (node) node.dataset.calendarInteractive = "true";
}

export function Calendar({ calendar }: { calendar: CalendarState }) {
  const { t } = useLocale();
  const { focusDay, today, byDay, change } = calendar;
  return (
    <section id="calendar" aria-label={t("calendar.title")} ref={markInteractive}>
      <Card variant="offset" className="gap-3 p-3 min-[360px]:px-4 sm:gap-4 sm:px-6 sm:py-5">
        <MonthGrid focusDay={focusDay} today={today} marked={byDay} onChange={change} />
        <div className="min-h-13 border-t pt-2 sm:pt-3" aria-live="polite">
          <DayPreview calendar={calendar} />
        </div>
      </Card>
    </section>
  );
}
