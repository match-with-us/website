import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCalendar from "@tabler/icons-react/icons/IconCalendar";
import { Link } from "@tanstack/react-router";
import type { Competition } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { formatEndpoint } from "@/lib/time";
import { Badge } from "./ui/badge";
export function Status({ value }: { value: string }) {
  const { t } = useLocale();
  return (
    <Badge
      variant={value === "ongoing" ? "default" : value === "upcoming" ? "secondary" : "outline"}
    >
      {value === "ongoing"
        ? t("directory.ongoing")
        : value === "upcoming"
          ? t("directory.upcoming")
          : t("directory.ended")}
    </Badge>
  );
}
export function EventRows({ items }: { items: Competition[] }) {
  const { lang, t } = useLocale();
  if (!items.length)
    return (
      <div className="grid justify-items-center gap-3 border border-dashed px-4 py-10 text-center text-muted-foreground">
        <IconCalendar size={28} stroke={1.3} />
        <p>{t("directory.empty")}</p>
      </div>
    );
  return (
    <ul className="divide-y border-y">
      {items.map((c) => (
        <li key={c.id}>
          <Link
            className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-4"
            to="/competition/$id"
            params={{ id: c.id }}
          >
            <div>
              <Status value={c.status} />
              {(c.withdrawn || c.moderated) && (
                <span className="ml-2 text-xs text-muted-foreground">
                  {c.moderated ? t("detail.moderated") : t("detail.withdrawn")}
                </span>
              )}
            </div>
            <div className="col-start-1 row-start-2 min-w-0 space-y-1 break-words text-sm text-muted-foreground [&>h3]:text-foreground group-hover:[&>h3]:underline">
              <h3>{c.title}</h3>
              <span>{c.organizer}</span>
            </div>
            <div className="col-start-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <IconCalendar size={14} />
              {formatEndpoint(c.start, c.timezone, lang)} –{" "}
              {formatEndpoint(c.end, c.timezone, lang)}
            </div>
            <IconArrowUpRight
              className="col-start-2 row-span-3 row-start-1 text-muted-foreground"
              size={17}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
