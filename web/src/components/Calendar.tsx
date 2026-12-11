import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCalendarMonth from "@tabler/icons-react/icons/IconCalendarMonth";
import { type ReactNode, useEffect, useState } from "react";
import { enUS } from "react-day-picker/locale/en-US";
import { zhCN } from "react-day-picker/locale/zh-CN";
import { type CalendarEvent, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone, localDay } from "@/lib/time";
import { ErrorNotice } from "./common";
import { Button, buttonVariants } from "./ui/button";
import { Calendar as MonthGrid } from "./ui/calendar";
import { Card, CardContent, CardFooter } from "./ui/card";

const fromDay = (day: string) => new Date(`${day}T12:00:00`);
function dayKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function useCalendarSelection() {
  const today =
    (typeof document !== "undefined" && document.documentElement.dataset.today) ||
    localDay(new Date());
  const [selected, storeDay] = useState(today);
  function selectDay(day: string) {
    storeDay(day);
  }
  function changeMonth(month: string) {
    storeDay(month === today.slice(0, 7) ? today : `${month}-01`);
  }
  return { today, month: selected.slice(0, 7), selected, selectDay, changeMonth };
}
type CalendarProps = {
  scope?: "global" | "personal";
  selection?: ReturnType<typeof useCalendarSelection>;
};
export function Calendar({ scope = "global", selection }: CalendarProps) {
  const [interactive, setInteractive] = useState(false);
  useEffect(() => setInteractive(true), []);
  const local = useCalendarSelection();
  const { today, month, selected, selectDay, changeMonth } = selection ?? local;
  const { t, lang } = useLocale();
  const events = useResource<CalendarEvent[]>(`/calendar?month=${month}&scope=${scope}`, true);
  const label = new Intl.DateTimeFormat(lang, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(fromDay(selected));
  const picked = events.data?.filter((e) => e.day === selected) ?? [];
  const marked = new Set(events.data?.map((e) => e.day));
  return (
    <CalendarFrame
      interactive={interactive}
      loaded={events.isSuccess ? month : undefined}
      onToday={() => selectDay(today)}
      grid={
        <MonthGrid
          className="w-full p-0"
          classNames={{
            root: "w-full",
            caption_label: "font-serif text-xl font-semibold",
            weekdays: "grid grid-cols-7",
            weekday: "text-center font-mono text-xs font-normal text-muted-foreground",
            week: "mt-1 grid grid-cols-7",
            day: "group/day relative min-w-0 text-center",
            day_button: "aspect-auto h-8 min-w-0",
          }}
          mode="single"
          required
          weekStartsOn={1}
          locale={lang === "en" ? enUS : zhCN}
          today={fromDay(today)}
          month={fromDay(`${month}-01`)}
          selected={fromDay(selected)}
          onMonthChange={(d) => changeMonth(dayKey(d).slice(0, 7))}
          onSelect={(d) => selectDay(dayKey(d))}
          modifiers={{ event: (d) => marked.has(dayKey(d)) }}
          modifiersClassNames={{
            event:
              "[&_button]:after:absolute [&_button]:after:bottom-1 [&_button]:after:size-1 [&_button]:after:rounded-full [&_button]:after:bg-current",
          }}
          labels={{
            labelDayButton: (d) =>
              dayKey(d) + (marked.has(dayKey(d)) ? ` · ${t("calendar.hasEvents")}` : ""),
            labelNext: () => t("calendar.nextMonth"),
            labelPrevious: () => t("calendar.previousMonth"),
          }}
        />
      }
      agenda={
        <>
          <strong>{label}</strong>
          {events.error ? (
            <>
              <ErrorNotice error={events.error} />
              <Button
                variant="outline"
                className="justify-self-start"
                onClick={() => void events.refetch()}
              >
                {t("common.retryAction")}
              </Button>
            </>
          ) : events.isPending ? (
            <p>{t("calendar.loading")}</p>
          ) : picked.length === 0 ? (
            <p>{t("calendar.empty")}</p>
          ) : (
            picked.map((e) => (
              <a
                className="flex items-center gap-2 hover:underline"
                key={e.competitionId + e.kind}
                href={`/competition/${e.competitionId}`}
              >
                <span className="shrink-0 text-xs text-muted-foreground">
                  {e.kind === "start" ? t("calendar.starts") : t("calendar.ends")}
                  {e.time &&
                    " · " +
                      new Intl.DateTimeFormat(lang, {
                        timeStyle: "short",
                        timeZone: calendarZone,
                      }).format(new Date(e.time))}
                </span>
                {e.title}
                <IconArrowUpRight size={14} />
              </a>
            ))
          )}
        </>
      }
    />
  );
}

export function CalendarFrame({
  grid,
  agenda,
  onToday,
  interactive = false,
  loaded,
}: {
  grid: ReactNode;
  agenda: ReactNode;
  onToday?: () => void;
  interactive?: boolean;
  loaded?: string;
}) {
  const { t } = useLocale();
  return (
    <section
      aria-label={t("calendar.title")}
      data-calendar-interactive={interactive || undefined}
      data-calendar-loaded={loaded}
    >
      <Card size="sm" className="gap-0 border pt-0 shadow-none">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 bg-foreground px-3 py-2 text-background">
          <span aria-hidden="true" className="grid items-center justify-items-start">
            <span
              className={buttonVariants({
                variant: "secondary",
                className: "invisible col-start-1 row-start-1",
              })}
            >
              {t("calendar.today")}
            </span>
            <IconCalendarMonth size={17} className="col-start-1 row-start-1" />
          </span>
          <strong className="text-center font-mono text-xs font-semibold uppercase">
            {t("calendar.title")}
          </strong>
          <Button className="justify-self-end" variant="secondary" type="button" onClick={onToday}>
            {t("calendar.today")}
          </Button>
        </div>
        <CardContent className="min-w-0 py-3">{grid}</CardContent>
        <CardFooter className="@container/agenda items-start">
          <div
            className="grid min-h-24 w-full content-start gap-1 border-t pt-3 text-sm @2xs/agenda:min-h-16"
            aria-live="polite"
          >
            {agenda}
          </div>
        </CardFooter>
      </Card>
    </section>
  );
}
