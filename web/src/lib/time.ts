import { parseDateTime, toZoned } from "@internationalized/date";
import type { Competition, Endpoint } from "./api";
export const calendarZone = "Asia/Shanghai";

type ScheduleBounds = Record<
  "start" | "end" | "registrationStart" | "registrationEnd",
  Endpoint | string | null
>;

// Both the editor's local date strings and persisted instants use the same completeness rule.
export function hasAutomaticStatus({
  start,
  end,
  registrationStart,
  registrationEnd,
}: ScheduleBounds) {
  return Boolean(start && end && !!registrationStart === !!registrationEnd);
}

// SSR shares these across requests, so bound the cache as event time zones vary.
const formatters = new Map<string, Intl.DateTimeFormat>();
export function dateFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    if (formatters.size >= 128) formatters.clear();
    formatters.set(key, formatter);
  }
  return formatter;
}

export function localDay(date: Date, zone = calendarZone) {
  return dateFormatter("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: zone,
  }).format(date);
}
export function formatEndpoint(e: Endpoint, zone: string, lang: string) {
  return dateFormatter(lang, {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: zone,
  }).format(new Date(e.at));
}
export function formatZoneOffset(zone: string, date: Date) {
  const offset = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value;
  return offset === "GMT" ? "UTC+00:00" : offset?.replace("GMT", "UTC");
}

export function endpointInput(e: Endpoint | null | undefined, zone: string) {
  if (!e) return "";
  return dateFormatter("sv-SE", {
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
}
export function makeEndpoint(value: string, zone: string, original?: Endpoint | null): Endpoint {
  // Preserve precision and the selected side of a repeated local hour.
  if (original && endpointInput(original, zone) === value) return original;
  return { at: toZoned(parseDateTime(value), zone, "reject").toAbsoluteString() };
}

export function nextStatusRefresh(
  items: Pick<Competition, "nextTransitionAt">[],
  now = Date.now(),
) {
  let delay = 30_000;
  for (const event of items) {
    if (!event.nextTransitionAt) continue;
    const boundary = Date.parse(event.nextTransitionAt);
    if (boundary > now) delay = Math.min(delay, boundary - now + 100);
  }
  return delay;
}
