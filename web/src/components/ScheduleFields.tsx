import { parseDateTime, toZoned } from "@internationalized/date";
import { useMemo, useState } from "react";
import type { Competition, Endpoint } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { endpointInput, formatZoneOffset } from "@/lib/time";
import { Field, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";

function TimeZoneField({
  zone,
  onChange,
  reference,
}: {
  zone: string;
  onChange: (zone: string) => void;
  reference: Date;
}) {
  const { t } = useLocale();
  const [search, setSearch] = useState(zone);
  const [active, setActive] = useState(false);
  const zones = useMemo(
    () => new Set([zone, "Asia/Shanghai", "UTC", ...Intl.supportedValuesOf("timeZone")]),
    [zone],
  );
  const options = active
    ? Array.from(zones)
        .filter((id) => id.toLowerCase().includes(search.toLowerCase()))
        .slice(0, 16)
    : [];
  return (
    <Field>
      <FieldLabel htmlFor="event-zone">
        {t("editor.timeZone")} · {formatZoneOffset(zone, reference)}
      </FieldLabel>
      <Input
        id="event-zone"
        required
        autoComplete="off"
        aria-label={t("editor.timeZone")}
        list="zones"
        value={search}
        onFocus={(e) => {
          setActive(true);
          e.target.select();
        }}
        onBlur={() => setActive(false)}
        onChange={(e) => {
          const next = e.target.value;
          setSearch(next);
          e.target.setCustomValidity(zones.has(next) ? "" : t("editor.emptyTimeZones"));
          if (zones.has(next)) onChange(next);
        }}
      />
      <datalist id="zones">
        {options.map((id) => (
          <option key={id} value={id}>
            {formatZoneOffset(id, reference)}
          </option>
        ))}
      </datalist>
    </Field>
  );
}

function DateField({
  kind,
  endpoint,
  zone,
  onChange,
}: {
  kind: "start" | "end";
  endpoint?: Endpoint;
  zone: string;
  onChange?: (value: string) => void;
}) {
  const { t } = useLocale();
  const [day, setDay] = useState(() => endpointInput(endpoint, zone).slice(0, 10));
  const [clock, setClock] = useState(() => endpointInput(endpoint, zone).slice(11) || "00:00:00");
  const label = t(kind === "start" ? "editor.start" : "editor.end");
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-[1.15fr_1fr] gap-2">
        <Input
          id={`${kind}-date`}
          type="date"
          required
          value={day}
          aria-label={label}
          onChange={(e) => {
            setDay(e.target.value);
            onChange?.(`${e.target.value}T${clock}`);
          }}
        />
        <Input
          id={`${kind}-time`}
          type="time"
          step={1}
          required
          value={clock}
          aria-label={`${label} · ${t("editor.time")}`}
          onChange={(e) => {
            setClock(e.target.value);
            onChange?.(`${day}T${e.target.value}`);
          }}
        />
      </div>
      <input
        name={kind}
        type="hidden"
        value={`${day}T${clock.length === 5 ? `${clock}:00` : clock}`}
      />
    </fieldset>
  );
}

export function ScheduleFields({
  initial,
  zone,
  onZoneChange,
}: {
  initial?: Competition;
  zone: string;
  onZoneChange: (zone: string) => void;
}) {
  const { t } = useLocale();
  const [start, setStart] = useState(() => endpointInput(initial?.start, zone));
  const reference = useMemo(() => {
    try {
      return toZoned(parseDateTime(start), zone).toDate();
    } catch {
      return new Date();
    }
  }, [start, zone]);
  return (
    <section className="grid gap-5 border-t pt-6">
      <h2>{t("editor.schedule")}</h2>
      <TimeZoneField zone={zone} onChange={onZoneChange} reference={reference} />
      <div className="grid gap-5 @2xl/editor:grid-cols-2">
        <DateField kind="start" endpoint={initial?.start} zone={zone} onChange={setStart} />
        <DateField kind="end" endpoint={initial?.end} zone={zone} />
      </div>
    </section>
  );
}
