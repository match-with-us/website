import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCalendar from "@tabler/icons-react/icons/IconCalendar";
import type { CompetitionSummary } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone } from "@/lib/time";
import { AppLink } from "./common";

export function Status({ value }: { value: CompetitionSummary["status"] }) {
  const { t } = useLocale();
  const dot = {
    ongoing: "bg-chart-4",
    upcoming: "border border-link",
    ended: "bg-muted-foreground",
  }[value];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium @2xl/events:text-sm">
      <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
      {t(`directory.${value}`)}
    </span>
  );
}

export function ScheduleRange({
  event,
  agenda = false,
}: {
  event: CompetitionSummary;
  agenda?: boolean;
}) {
  const { lang } = useLocale();
  const start = new Date(event.start.at);
  const end = new Date(event.end.at);
  const dates = new Intl.DateTimeFormat(lang, {
    month: lang === "en" ? "short" : "long",
    day: "numeric",
    year: agenda ? undefined : "numeric",
    timeZone: agenda ? calendarZone : event.timezone,
  });
  return <span className="tabular-nums">{dates.formatRange(start, end)}</span>;
}

function EventRow({ event }: { event: CompetitionSummary }) {
  const { t, lang } = useLocale();
  const start = new Date(event.start.at);
  return (
    <AppLink
      href={`/competition/${event.id}`}
      className="group grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 py-4 hover:bg-muted/50 focus-visible:-outline-offset-2 @2xl/events:grid-cols-[4rem_minmax(0,1fr)_auto_6rem_auto] @2xl/events:gap-5 @2xl/events:px-2 @2xl/events:py-5"
    >
      <time
        aria-hidden="true"
        dateTime={event.start.at}
        className="hidden text-center @2xl/events:block"
      >
        <span className="block font-serif text-2xl font-semibold tabular-nums">
          {new Intl.DateTimeFormat("en", { day: "2-digit", timeZone: event.timezone }).format(
            start,
          )}
        </span>
        <span className="text-xs text-muted-foreground">
          {new Intl.DateTimeFormat(lang, { month: "short", timeZone: event.timezone }).format(
            start,
          )}
        </span>
      </time>
      <div className="min-w-0 space-y-1 break-words font-content">
        <h3 className="font-content text-base font-medium text-wrap group-hover:underline @2xl/events:text-lg">
          {event.title}
        </h3>
        <p className="text-xs text-muted-foreground @2xl/events:text-sm">{event.organizer}</p>
      </div>
      <div className="col-start-1 row-start-2 text-xs text-muted-foreground @2xl/events:col-start-auto @2xl/events:row-start-auto @2xl/events:text-sm @2xl/events:text-foreground">
        <ScheduleRange event={event} />
      </div>
      <div className="col-start-2 row-span-2 row-start-1 grid gap-1 @2xl/events:col-start-auto @2xl/events:row-span-1 @2xl/events:row-start-auto">
        <Status value={event.status} />
        {event.withdrawn && <small>{t("detail.withdrawn")}</small>}
        {event.moderated && <small>{t("detail.moderated")}</small>}
      </div>
      <IconArrowUpRight
        aria-hidden="true"
        className="col-start-3 row-span-2 row-start-1 size-4 group-hover:text-link @2xl/events:col-start-auto @2xl/events:row-span-1 @2xl/events:row-start-auto @2xl/events:size-5"
      />
    </AppLink>
  );
}

export function EventRows({ items }: { items: CompetitionSummary[] }) {
  const { t } = useLocale();
  if (!items.length)
    return (
      <div className="grid justify-items-center gap-3 border border-dashed px-4 py-10 text-center text-muted-foreground">
        <IconCalendar aria-hidden="true" size={28} />
        <p>{t("directory.empty")}</p>
      </div>
    );
  return (
    <ul className="@container/events divide-y border-y border-t-foreground">
      {items.map((event) => (
        <li key={event.id}>
          <EventRow event={event} />
        </li>
      ))}
    </ul>
  );
}
