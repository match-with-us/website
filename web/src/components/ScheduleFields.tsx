import { parseDateTime, toZoned } from "@internationalized/date";
import IconChevronDown from "@tabler/icons-react/icons/IconChevronDown";
import { useMemo, useState } from "react";
import type { Competition, Endpoint } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone, endpointInput, formatZoneOffset } from "@/lib/time";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Field, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";

// The portal mounts the list only while the menu is open.
function ZoneOptions({ zone, reference }: { zone: string; reference: Date }) {
  const options = useMemo(
    () =>
      Array.from(
        new Set([calendarZone, "UTC", ...Intl.supportedValuesOf("timeZone"), zone]),
        (id) => ({ id, offset: formatZoneOffset(id, reference) }),
      ),
    [zone, reference],
  );
  return options.map(({ id, offset }) => (
    <DropdownMenuRadioItem key={id} value={id} label={id} closeOnClick>
      <span className="break-all">{id}</span>
      <span className="ml-auto text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {offset}
      </span>
    </DropdownMenuRadioItem>
  ));
}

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
  return (
    <Field>
      <FieldLabel htmlFor="event-zone">{t("editor.timeZone")}</FieldLabel>
      <DropdownMenu>
        <DropdownMenuTrigger
          id="event-zone"
          aria-label={t("editor.timeZone")}
          render={
            <Button
              type="button"
              variant="outline"
              className="w-full min-w-0 justify-between px-3 text-sm tracking-normal normal-case"
            />
          }
        >
          <span className="truncate">
            {zone} · {formatZoneOffset(zone, reference)}
          </span>
          <IconChevronDown aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup value={zone} onValueChange={onChange}>
            <ZoneOptions zone={zone} reference={reference} />
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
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
