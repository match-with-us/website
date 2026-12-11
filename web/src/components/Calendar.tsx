import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCalendarMonth from "@tabler/icons-react/icons/IconCalendarMonth";
import { useState } from "react";
import { enUS } from "react-day-picker/locale/en-US";
import { zhCN } from "react-day-picker/locale/zh-CN";
import { type CalendarEvent, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone, localDay } from "@/lib/time";
import { ErrorNotice } from "./common";
import { Button } from "./ui/button";
import { Calendar as MonthGrid } from "./ui/calendar";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "./ui/card";

const fromDay = (day: string) => new Date(`${day}T12:00:00`);
function dayKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function Calendar({ scope = "global" }: { scope?: "global" | "personal" }) {
  const { t, lang } = useLocale();
  const today = localDay(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, select] = useState(today);
  const events = useResource<CalendarEvent[]>(`/calendar?month=${month}&scope=${scope}`, true);
  const label = new Intl.DateTimeFormat(lang, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(fromDay(selected));
  const picked = events.data?.filter((e) => e.day === selected) ?? [];
  const marked = new Set(events.data?.map((e) => e.day));
  return (
    <section aria-label={t("calendar.title")}>
      <Card size="sm">
        <CardHeader className="items-center">
          <CardTitle className="flex items-center gap-2">
            <IconCalendarMonth size={17} />
            {t("calendar.title")}
          </CardTitle>
          <CardAction>
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => {
                setMonth(today.slice(0, 7));
                select(today);
              }}
            >
              {t("calendar.today")}
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex justify-center">
          <MonthGrid
            mode="single"
            required
            weekStartsOn={1}
            locale={lang === "en" ? enUS : zhCN}
            today={fromDay(today)}
            month={fromDay(`${month}-01`)}
            selected={fromDay(selected)}
            onMonthChange={(d) => {
              const next = dayKey(d).slice(0, 7);
              setMonth(next);
              select(next === today.slice(0, 7) ? today : `${next}-01`);
            }}
            onSelect={(d) => {
              const key = dayKey(d);
              setMonth(key.slice(0, 7));
              select(key);
            }}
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
        </CardContent>
        <CardFooter className="items-start">
          <div className="grid w-full gap-1 border-t pt-3 text-sm" aria-live="polite">
            <strong>{label}</strong>
            {events.error ? (
              <ErrorNotice error={events.error} />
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
          </div>
        </CardFooter>
      </Card>
    </section>
  );
}
