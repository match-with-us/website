import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCalendar from "@tabler/icons-react/icons/IconCalendar";
import { memo } from "react";
import type { CompetitionSummary } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone, dateFormatter } from "@/lib/time";
import { AppLink } from "./common";
import { HashtagLinks } from "./Hashtags";

export function Status({ value }: { value: CompetitionSummary["status"] }) {
  const { t } = useLocale();
  if (!value) return null;
  const dot = {
    registration: "bg-link",
    ongoing: "bg-chart-4",
    upcoming: "border border-link",
    ended: "bg-muted-foreground",
  }[value];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium @2xl/events:text-sm">
      <span aria-hidden="true" className={`size-2 ${dot}`} />
      {t(`directory.${value}`)}
    </span>
  );
}

export function primaryDate(event: CompetitionSummary) {
  return event.start ?? event.end ?? event.registrationStart ?? event.registrationEnd;
}

export function ScheduleRange({
  event,
  agenda = false,
}: {
  event: CompetitionSummary;
  agenda?: boolean;
}) {
  const { lang, t } = useLocale();
  const single = primaryDate(event);
  if (!single) return <span>{t("detail.noSchedule")}</span>;
  const dates = dateFormatter(lang, {
    month: lang === "en" ? "short" : "long",
    day: "numeric",
    year: agenda ? undefined : "numeric",
    timeZone: agenda ? calendarZone : event.timezone,
  });
  if (event.start && event.end)
    return (
      <span className="tabular-nums">
        {dates.formatRange(new Date(event.start.at), new Date(event.end.at))}
      </span>
    );
  const label = event.start
    ? "start"
    : event.end
      ? "end"
      : event.registrationStart
        ? "registrationStart"
        : "registrationEnd";
  return (
    <span className="tabular-nums">
      {t(`calendar.${label}`)} · {dates.format(new Date(single.at))}
    </span>
  );
}

const EventRow = memo(function EventRow({ event }: { event: CompetitionSummary }) {
  const { t, lang } = useLocale();
  const date = primaryDate(event);
  const start = date ? new Date(date.at) : null;
  return (
    <>
      <AppLink
        href={`/competition/${event.id}`}
        className="group grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 py-4 hover:bg-muted/50 focus-visible:-outline-offset-2 @2xl/events:grid-cols-[4rem_minmax(0,1fr)_auto_8rem_auto] @2xl/events:gap-5 @2xl/events:px-2 @2xl/events:py-5"
      >
        {date && start ? (
          <time
            aria-hidden="true"
            dateTime={date.at}
            className="hidden text-center @2xl/events:block"
          >
            <span className="block font-serif text-2xl font-semibold tabular-nums">
              {dateFormatter("en", { day: "2-digit", timeZone: event.timezone }).format(start)}
            </span>
            <span className="text-xs text-muted-foreground">
              {dateFormatter(lang, { month: "short", timeZone: event.timezone }).format(start)}
            </span>
          </time>
        ) : (
          <IconCalendar
            aria-hidden="true"
            className="mx-auto hidden text-muted-foreground @2xl/events:block"
          />
        )}
        <div className="min-w-0 space-y-1 break-words">
          <h3 className="text-lg text-wrap group-hover:underline @2xl/events:text-xl">
            {event.title || t("detail.untitled")}
          </h3>
          <p className="font-content text-xs text-muted-foreground @2xl/events:text-sm">
            {event.organizer}
          </p>
        </div>
        <div className="col-start-1 row-start-2 text-xs text-muted-foreground @2xl/events:col-start-auto @2xl/events:row-start-auto @2xl/events:text-sm @2xl/events:text-foreground">
          <ScheduleRange event={event} />
        </div>
        <div className="col-start-2 row-span-2 row-start-1 grid gap-1 @2xl/events:col-start-auto @2xl/events:row-span-1 @2xl/events:row-start-auto">
          <Status value={event.status} />
          {!event.published && (
            <small className="text-muted-foreground">{t("directory.unpublished")}</small>
          )}
          {event.moderated && <small>{t("detail.moderated")}</small>}
        </div>
        <IconArrowUpRight
          aria-hidden="true"
          className="col-start-3 row-span-2 row-start-1 size-4 group-hover:text-link @2xl/events:col-start-auto @2xl/events:row-span-1 @2xl/events:row-start-auto @2xl/events:size-5"
        />
      </AppLink>
      {!!event.hashtags.length && (
        <div className="-mt-2 pb-4 @2xl/events:pl-23">
          <HashtagLinks tags={event.hashtags} />
        </div>
      )}
    </>
  );
});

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
