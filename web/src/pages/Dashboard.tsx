import { parseDate } from "@internationalized/date";
import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCalendarMonth from "@tabler/icons-react/icons/IconCalendarMonth";
import { cn } from "cn";
import { useState } from "react";
import {
  Calendar,
  CalendarFeedback,
  type CalendarState,
  EventMoment,
  useCalendar,
} from "@/components/Calendar";
import { AppLink, ErrorNotice, Eyebrow, Page } from "@/components/common";
import { primaryDate, ScheduleRange } from "@/components/EventRows";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type CalendarEvent, type CompetitionSummary, useCompetitionPage } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone } from "@/lib/time";

function Timeline({
  events,
  today,
  items,
}: {
  events: CalendarEvent[];
  today: string;
  items: CompetitionSummary[];
}) {
  const { t, lang } = useLocale();
  const tomorrow = parseDate(today).add({ days: 1 }).toString();
  const weekday = new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" });
  const summaries = new Map(items.map((item) => [item.id, item]));
  return (
    <ol>
      {events.map((event) => {
        const current = event.day === today;
        const item = summaries.get(event.competitionId);
        return (
          <li
            className="group/row grid grid-cols-[2.5rem_1fr] gap-3 sm:grid-cols-[3rem_1fr] sm:gap-5"
            key={event.competitionId + event.kind}
          >
            <time
              dateTime={event.time}
              className={cn("pt-5 text-center sm:pt-6", current && "text-link")}
            >
              <span className="block font-serif text-2xl font-semibold tabular-nums">
                {Number(event.day.slice(-2))}
              </span>
              <span className="text-xs">
                {current
                  ? t("calendar.today")
                  : event.day === tomorrow && lang === "zh-CN"
                    ? t("calendar.tomorrow")
                    : weekday.format(new Date(event.day))}
              </span>
            </time>
            <div className="relative min-w-0 pl-4 before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-input/60 group-first/row:before:top-9 group-last/row:before:bottom-auto group-last/row:before:h-9 group-only/row:before:hidden sm:pl-6">
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-9 left-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-muted-foreground bg-card",
                  current && "border-link bg-link ring-4 ring-primary/15",
                )}
              />
              <AppLink
                className="group flex items-center justify-between gap-3 py-4 sm:py-5"
                href={`/competition/${event.competitionId}`}
              >
                <span className="min-w-0 space-y-1">
                  <span
                    className={cn(
                      "block text-xs",
                      current ? "font-semibold text-link" : "text-muted-foreground",
                    )}
                  >
                    <EventMoment event={event} />
                  </span>
                  <span className="block break-words font-content text-base font-medium group-hover:underline sm:text-lg">
                    {event.title}
                  </span>
                  {item && (
                    <span className="block text-xs text-muted-foreground sm:text-sm">
                      <ScheduleRange event={item} agenda />
                    </span>
                  )}
                </span>
                <IconArrowUpRight
                  className="size-4 shrink-0 group-hover:text-link sm:size-5"
                  aria-hidden="true"
                />
              </AppLink>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Agenda({
  calendar,
  personal,
  items,
}: {
  calendar: CalendarState;
  personal: boolean;
  items: CompetitionSummary[];
}) {
  const { t, lang } = useLocale();
  const { today, month, change, focusDay, selected, query, byDay } = calendar;
  const events = selected ? (byDay.get(focusDay) ?? []) : (query.data ?? []);
  const period = new Intl.DateTimeFormat(lang, {
    month: "long",
    year: "numeric",
    day: selected ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(focusDay));
  const thisMonth = month === today.slice(0, 7);
  const active =
    thisMonth && !selected
      ? items.filter(
          (item) =>
            item.status === "ongoing" && !events.some((event) => event.competitionId === item.id),
        )
      : [];
  return (
    <Card className="min-w-0 gap-0 border px-4 py-1 shadow-none ring-0 sm:px-7">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b py-4 sm:py-5">
        <h2 className="text-lg sm:text-xl">
          {selected || !thisMonth ? period : t("calendar.month")}
        </h2>
        {selected ? (
          <Button
            variant="link"
            className="h-7 px-0 tracking-normal text-link normal-case"
            onClick={() => change(focusDay, false)}
          >
            {t("calendar.overview")}
          </Button>
        ) : (
          events.length > 0 && (
            <span className="text-xs text-muted-foreground sm:text-sm">
              {t("calendar.count", { count: events.length })}
            </span>
          )
        )}
      </header>
      <div aria-live="polite">
        <CalendarFeedback query={query} />
        {events.length > 0 ? (
          <Timeline events={events} today={today} items={items} />
        ) : (
          query.data && (
            <div className="grid justify-items-center gap-4 py-12 text-center text-muted-foreground">
              <IconCalendarMonth stroke={1.4} size={36} aria-hidden="true" />
              <p>
                {selected
                  ? t("calendar.emptyDay")
                  : personal && !items.length && thisMonth
                    ? t("home.empty")
                    : t("calendar.emptyMonth")}
              </p>
              <AppLink
                href="/competition"
                className="inline-flex items-center gap-1 text-link hover:underline"
              >
                {t("account.browseCompetitions")} <IconArrowRight size={16} aria-hidden="true" />
              </AppLink>
            </div>
          )
        )}
        {active.length > 0 && (
          <section className="border-t pt-4">
            <h3 className="text-base">{t("home.active")}</h3>
            <ShortList items={active} />
          </section>
        )}
      </div>
      <AppLink
        href={personal ? "/competition?scope=personal" : "/competition"}
        className="flex items-center gap-2 border-t py-4 font-medium text-link hover:underline"
      >
        {personal ? t("home.viewFollowing") : t("home.viewDirectory")}
        <IconArrowRight size={16} aria-hidden="true" />
      </AppLink>
    </Card>
  );
}

function ShortList({ items }: { items: CompetitionSummary[] }) {
  const { lang, t } = useLocale();
  const date = new Intl.DateTimeFormat(lang, {
    month: "short",
    day: "numeric",
    timeZone: calendarZone,
  });
  return (
    <ul className="divide-y">
      {items.map((item) => {
        const instant = primaryDate(item)?.at;
        return (
          <li key={item.id}>
            <AppLink
              href={`/competition/${item.id}`}
              className="flex items-baseline gap-3 py-3.5 hover:underline"
            >
              {instant ? (
                <time
                  dateTime={instant}
                  className="shrink-0 text-xs tabular-nums text-muted-foreground"
                >
                  {date.format(new Date(instant))}
                </time>
              ) : (
                <span className="shrink-0 text-xs text-muted-foreground">
                  {t("detail.noSchedule")}
                </span>
              )}
              <span className="truncate font-content">{item.title}</span>
            </AppLink>
          </li>
        );
      })}
    </ul>
  );
}

export default function Dashboard({ today }: { today: string }) {
  const { t, lang } = useLocale();
  const [scope, setScope] = useState<"personal" | "global">("personal");
  const [show, setShow] = useState(false);
  const calendar = useCalendar(today, scope);
  const personal = useCompetitionPage("/competitions?scope=personal", "dashboard");
  const global = useCompetitionPage("/competitions?scope=global", "dashboard");
  const list = scope === "personal" ? personal : global;
  const suggestions = global.data?.items.filter((item) => !item.followed).slice(0, 2) ?? [];
  return (
    <Page className="@container/dashboard space-y-5 pt-6 lg:space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <Eyebrow>
            {new Intl.DateTimeFormat(lang, {
              weekday: "short",
              month: "long",
              year: "numeric",
              day: "numeric",
              timeZone: "UTC",
            }).format(new Date(calendar.today))}
          </Eyebrow>
          <Button
            type="button"
            variant="link"
            aria-expanded={show}
            aria-controls="calendar"
            onClick={() => setShow(!show)}
            className="h-8 gap-1 px-0 tracking-normal text-link normal-case @3xl/dashboard:hidden"
          >
            <IconCalendarMonth aria-hidden="true" />
            {show ? t("calendar.hide") : t("calendar.show")}
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl min-[360px]:text-3xl sm:text-4xl lg:text-[2.75rem]">
            {t("home.dashboard")}
          </h1>
          <fieldset aria-label={t("home.scope")} className="flex bg-muted p-1">
            {(["personal", "global"] as const).map((key) => (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                key={key}
                aria-label={t(key === "personal" ? "home.following" : "home.global")}
                aria-pressed={scope === key}
                onClick={() => setScope(key)}
                className="h-8 px-2 tracking-normal text-muted-foreground normal-case aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm sm:px-4 sm:text-sm"
              >
                {t(key === "personal" ? "home.followingTab" : "home.globalTab")}
              </Button>
            ))}
          </fieldset>
        </div>
      </div>
      <div className="grid items-start gap-5 @3xl/dashboard:grid-rows-[auto_auto_1fr] @3xl/dashboard:grid-cols-[minmax(0,1fr)_minmax(21rem,38%)] @3xl/dashboard:gap-8">
        <div
          className={cn(
            "min-w-0 @3xl/dashboard:col-start-2 @3xl/dashboard:row-start-1",
            !show && "hidden @3xl/dashboard:block",
          )}
        >
          <Calendar calendar={calendar} />
        </div>
        <div className="min-w-0 space-y-4 @3xl/dashboard:col-start-1 @3xl/dashboard:row-span-3 @3xl/dashboard:row-start-1">
          {list.error && <ErrorNotice error={list.error} />}
          <Agenda
            calendar={calendar}
            personal={scope === "personal"}
            items={list.data?.items ?? []}
          />
        </div>
        <Card className="min-w-0 gap-0 border bg-muted/80 px-5 py-2 shadow-none ring-0 @3xl/dashboard:col-start-2 @3xl/dashboard:row-start-2">
          <AppLink
            href="/competition"
            className="flex items-center justify-between gap-3 py-3 font-serif text-lg font-semibold hover:underline not-last:border-b"
          >
            {t("home.suggestions")}
            <IconArrowRight size={18} aria-hidden="true" />
          </AppLink>
          {suggestions.length > 0 && <ShortList items={suggestions} />}
        </Card>
      </div>
    </Page>
  );
}
