import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCalendar from "@tabler/icons-react/icons/IconCalendar";
import type { ReactNode } from "react";
import type { Competition } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { formatEndpoint } from "@/lib/time";
import { Badge } from "./ui/badge";
import { Card } from "./ui/card";

export function Status({ value }: { value: Competition["status"] }) {
  const { t } = useLocale();
  const dot = { ongoing: "bg-chart-4", upcoming: "bg-primary", ended: "bg-muted-foreground" }[
    value
  ];
  return (
    <Badge variant="outline" className="border border-border px-2 py-0.5 tracking-normal">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
      {t(`directory.${value}`)}
    </Badge>
  );
}

export function EventSchedule({ event }: { event: Competition }) {
  const { lang } = useLocale();
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 text-sm text-foreground/80">
      <IconCalendar className="size-4 shrink-0" aria-hidden="true" />
      <span>
        {formatEndpoint(event.start, event.timezone, lang)} –{" "}
        {formatEndpoint(event.end, event.timezone, lang)}
      </span>
    </span>
  );
}

export function EventCardLayout({
  href,
  title,
  organizer,
  status,
  schedule,
}: {
  href: string;
  title: string;
  organizer: string;
  status: ReactNode;
  schedule: ReactNode;
}) {
  return (
    <Card className="@container gap-0 border py-0 shadow-none">
      <a
        href={href}
        className="group grid min-w-0 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 p-4 hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring @2xl:grid-cols-[auto_1fr_auto_auto]"
      >
        <div className="flex flex-wrap items-center gap-2">{status}</div>
        <div className="col-start-1 min-w-0 space-y-1 break-words @2xl:col-start-auto">
          <h3 className="group-hover:underline">{title}</h3>
          <p className="text-sm text-foreground/80">{organizer}</p>
        </div>
        <div className="col-start-1 @2xl:col-start-auto">{schedule}</div>
        <IconArrowUpRight
          aria-hidden="true"
          className="col-start-2 row-start-1 size-4 justify-self-end @2xl:col-start-auto @2xl:row-start-auto"
        />
      </a>
    </Card>
  );
}

function EventCard({ event }: { event: Competition }) {
  const { t } = useLocale();
  return (
    <EventCardLayout
      href={`/competition/${event.id}`}
      title={event.title}
      organizer={event.organizer}
      schedule={<EventSchedule event={event} />}
      status={
        <>
          <Status value={event.status} />
          {(event.withdrawn || event.moderated) && (
            <small>{event.moderated ? t("detail.moderated") : t("detail.withdrawn")}</small>
          )}
        </>
      }
    />
  );
}
export function EventRows({ items }: { items: Competition[] }) {
  const { t } = useLocale();
  if (!items.length)
    return (
      <div className="grid justify-items-center gap-3 border border-dashed px-4 py-10 text-center text-foreground/80">
        <IconCalendar aria-hidden="true" size={28} />
        <p>{t("directory.empty")}</p>
      </div>
    );
  return (
    <ul className="grid gap-2">
      {items.map((event) => (
        <li key={event.id}>
          <EventCard event={event} />
        </li>
      ))}
    </ul>
  );
}
