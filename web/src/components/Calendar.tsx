import { IconArrowUpRight, IconCalendarMonth } from "@tabler/icons-react";
import { useState } from "react";
import { enUS, zhCN } from "react-day-picker/locale";
import { type CalendarEvent, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone, localDay } from "@/lib/time";
import { ErrorNotice } from "./common";
import { Calendar as MonthGrid } from "./ui/calendar";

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
    <section className="calendar" aria-label={t("赛事月历", "Competition calendar")}>
      <div className="calendar-cap">
        <span>
          <IconCalendarMonth size={17} />
          {t("赛事月历", "Competition calendar")}
        </span>
        <button
          type="button"
          onClick={() => {
            setMonth(today.slice(0, 7));
            select(today);
          }}
        >
          {t("今天", "Today")}
        </button>
      </div>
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
        modifiersClassNames={{ event: "calendar-event" }}
        labels={{
          labelDayButton: (d) =>
            dayKey(d) + (marked.has(dayKey(d)) ? ` · ${t("有赛事节点", "Has events")}` : ""),
          labelNext: () => t("下个月", "Next month"),
          labelPrevious: () => t("上个月", "Previous month"),
        }}
      />
      <div className="agenda" aria-live="polite">
        <strong>{label}</strong>
        {events.error ? (
          <ErrorNotice error={events.error} />
        ) : events.isPending ? (
          <p>{t("正在读取日程…", "Loading agenda…")}</p>
        ) : picked.length === 0 ? (
          <p>{t("当日没有赛事开始或结束。", "No competitions start or end on this day.")}</p>
        ) : (
          picked.map((e) => (
            <a key={e.competitionId + e.kind} href={`/competition/${e.competitionId}`}>
              <span className="event-kind">
                {e.kind === "start" ? t("开始", "Starts") : t("结束", "Ends")}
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
    </section>
  );
}
