import { parseDate } from "@internationalized/date";
import IconChevronLeft from "@tabler/icons-react/icons/IconChevronLeft";
import IconChevronRight from "@tabler/icons-react/icons/IconChevronRight";
import { cn } from "cn";
import { type KeyboardEvent, memo, useEffect, useRef } from "react";
import { useLocale } from "@/lib/locale";
import { dateFormatter } from "@/lib/time";
import { Button } from "./button";

type MonthGridProps = {
  today: string;
  focusDay: string;
  marked: { has(day: string): boolean };
  onChange: (day: string, select: boolean) => void;
};

function mondayIndex(date: Date) {
  return (date.getUTCDay() + 6) % 7;
}

export const MonthGrid = memo(function MonthGrid({
  today,
  focusDay,
  marked,
  onChange,
}: MonthGridProps) {
  const { t, lang } = useLocale();
  const current = parseDate(focusDay);
  const first = current.set({ day: 1 });
  const firstDate = first.toDate("UTC");
  const start = mondayIndex(firstDate);
  const weekCount = Math.ceil((start + first.calendar.getDaysInMonth(first)) / 7);
  const month = dateFormatter(lang, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(firstDate);
  const weekday = dateFormatter(lang, {
    weekday: lang === "en" ? "short" : "narrow",
    timeZone: "UTC",
  });
  const target = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (restoreFocus.current && target.current?.dataset.day === focusDay) {
      target.current.focus();
      restoreFocus.current = false;
    }
  }, [focusDay]);

  function moveFocus(e: KeyboardEvent<HTMLButtonElement>, day: string) {
    const date = parseDate(day);
    const index = mondayIndex(date.toDate("UTC"));
    const step = {
      ArrowLeft: { days: -1 },
      ArrowRight: { days: 1 },
      ArrowUp: { days: -7 },
      ArrowDown: { days: 7 },
      Home: { days: -index },
      End: { days: 6 - index },
      PageUp: { months: e.shiftKey ? -12 : -1 },
      PageDown: { months: e.shiftKey ? 12 : 1 },
    }[e.key];
    if (!step || e.metaKey || e.altKey || e.ctrlKey) return;
    e.preventDefault();
    const next = date.add(step).toString();
    if (next === focusDay) return;
    restoreFocus.current = true;
    onChange(next, true);
  }

  return (
    <div data-slot="calendar" className="@container/calendar">
      <div className="mb-1 flex items-center justify-between gap-1 @xs/calendar:mb-3">
        <h2
          className="text-base @xs/calendar:text-xl @[22rem]/calendar:text-2xl"
          aria-live="polite"
        >
          {month}
        </h2>
        <div className="flex items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("calendar.previousMonth")}
            onClick={() => onChange(first.subtract({ months: 1 }).toString(), false)}
          >
            <IconChevronLeft className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="border-input px-2 tracking-normal normal-case"
            onClick={() => onChange(today, true)}
          >
            {t("calendar.today")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("calendar.nextMonth")}
            onClick={() => onChange(first.add({ months: 1 }).toString(), false)}
          >
            <IconChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
      {/* biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: This calendar implements the ARIA date grid with arrow navigation and roving tabindex. */}
      <table role="grid" aria-label={month} className="w-full table-fixed text-center tabular-nums">
        <thead>
          <tr>
            {Array.from({ length: 7 }, (_, col) => {
              const label = weekday.format(first.add({ days: col - start }).toDate("UTC"));
              return (
                <th
                  className="h-7 text-xs font-normal text-muted-foreground"
                  scope="col"
                  key={label}
                >
                  {label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: weekCount }, (_, row) => {
            const monday = first.add({ days: row * 7 - start });
            return (
              <tr key={monday.toString()}>
                {Array.from({ length: 7 }, (_, col) => {
                  const date = monday.add({ days: col });
                  const day = date.toString();
                  const selected = day === focusDay;
                  const hasEvents = marked.has(day);
                  return (
                    <td key={day} className="p-px">
                      <button
                        ref={selected ? target : null}
                        type="button"
                        data-day={day}
                        aria-pressed={selected}
                        aria-label={hasEvents ? `${day} · ${t("calendar.hasEvents")}` : day}
                        aria-current={day === today ? "date" : undefined}
                        tabIndex={selected ? 0 : -1}
                        className={cn(
                          "relative mx-auto grid h-8 w-full max-w-10 cursor-pointer place-items-center font-medium focus-visible:-outline-offset-2 @[22rem]/calendar:h-9",
                          selected
                            ? "bg-primary font-semibold text-primary-foreground focus-visible:outline-primary-foreground"
                            : "hover:bg-muted",
                          !selected && day === today && "ring-1 ring-inset ring-link text-link",
                          date.month !== current.month && "text-muted-foreground",
                        )}
                        onClick={() => {
                          restoreFocus.current = !selected;
                          onChange(day, true);
                        }}
                        onKeyDown={(e) => moveFocus(e, day)}
                      >
                        {date.day}
                        {hasEvents && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute bottom-0.5 size-1 rounded-full",
                              selected ? "bg-current" : "bg-link",
                            )}
                          />
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
