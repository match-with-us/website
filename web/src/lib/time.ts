import { parseDate, parseDateTime, toZoned } from "@internationalized/date";
import type { Competition, Endpoint } from "./api";
export const calendarZone = "Asia/Shanghai";
export function localDay(date: Date, zone = calendarZone) {
  return new Intl.DateTimeFormat("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: zone,
  }).format(date);
}
export function formatEndpoint(e: Endpoint, zone: string, lang: string) {
  if ("date" in e && e.date)
    return new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeZone: "UTC" }).format(
      new Date(`${e.date}T12:00:00Z`),
    );
  if ("at" in e && e.at)
    return new Intl.DateTimeFormat(lang, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: zone,
    }).format(new Date(e.at));
  return "";
}
export function formatZoneOffset(zone: string, date: Date) {
  const offset = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value;
  return offset === "GMT" ? "UTC+00:00" : offset?.replace("GMT", "UTC");
}

export function endpointInput(e: Endpoint | undefined, zone: string) {
  if (!e) return "";
  if ("date" in e && e.date) return e.date;
  if ("at" in e && e.at)
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .format(new Date(e.at))
      .replace(" ", "T");
  return "";
}
export function makeEndpoint(value: string, precise: boolean, zone: string): Endpoint {
  return precise
    ? { at: toZoned(parseDateTime(value), zone, "reject").toAbsoluteString() }
    : { date: parseDate(value).toString() };
}

export function nextStatusRefresh(items: Competition[], now = Date.now()) {
  let delay = 30_000;
  for (const event of items) {
    if (event.status === "ended") continue;
    const ending = event.status === "ongoing";
    const value = ending ? event.end : event.start;
    const boundary =
      "at" in value
        ? Date.parse(value.at)
        : parseDate(value.date)
            .add({ days: ending ? 1 : 0 })
            .toDate(event.timezone)
            .getTime();
    if (boundary > now) delay = Math.min(delay, boundary - now + 100);
  }
  return delay;
}
