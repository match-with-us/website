import { parseDateTime, toZoned } from "@internationalized/date";
import IconChevronDown from "@tabler/icons-react/icons/IconChevronDown";
import { useMemo, useState } from "react";
import type { Competition, Endpoint } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { endpointInput, formatZoneOffset } from "@/lib/time";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Field, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

function TimeZoneMenu({
  zone,
  onChange,
  reference,
}: {
  zone: string;
  onChange: (zone: string) => void;
  reference: Date;
}) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const options = useMemo(
    () =>
      open ? Array.from(new Set([...Intl.supportedValuesOf("timeZone"), "UTC", zone])).sort() : [],
    [open, zone],
  );
  return (
    <Field>
      <FieldLabel htmlFor="event-zone">{t("editor.timeZone")}</FieldLabel>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          id="event-zone"
          aria-label={t("editor.timeZone")}
          render={
            <Button
              type="button"
              variant="outline"
              className="min-w-0 justify-between overflow-hidden normal-case tracking-normal"
            />
          }
        >
          <span className="truncate">
            {zone} · {formatZoneOffset(zone, reference)}
          </span>
          <IconChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="max-w-[var(--available-width)]">
          <DropdownMenuRadioGroup value={zone} onValueChange={onChange}>
            {options.map((id) => (
              <DropdownMenuRadioItem closeOnClick key={id} value={id} label={id}>
                <span className="break-all">{id}</span>
                <span className="ml-auto whitespace-nowrap text-muted-foreground">
                  {formatZoneOffset(id, reference)}
                </span>
              </DropdownMenuRadioItem>
            ))}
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
  const { lang, t } = useLocale();
  const initial = endpointInput(endpoint, zone);
  const [precise, setPrecise] = useState(Boolean(endpoint && "at" in endpoint));
  const [parts, setParts] = useState(() => ({
    year: initial.slice(0, 4),
    month: initial.slice(5, 7),
    day: initial.slice(8, 10),
  }));
  const [time, setTime] = useState(() => initial.slice(11) || "00:00");
  const layout = useMemo(
    () =>
      new Intl.DateTimeFormat(lang, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "UTC",
      }).formatToParts(new Date(Date.UTC(2001, 10, 22))),
    [lang],
  );
  const label = t(kind === "start" ? "editor.start" : "editor.end");
  function dateValue(p: typeof parts) {
    return p.year.length === 4 && p.month && p.day
      ? [p.year, p.month.padStart(2, "0"), p.day.padStart(2, "0")].join("-")
      : "";
  }
  function combined(p: typeof parts, exact: boolean, clock: string) {
    const day = dateValue(p);
    return day && exact ? `${day}T${clock}` : day;
  }
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <Label htmlFor={`${kind}-precise`}>
        <Checkbox
          id={`${kind}-precise`}
          name={`${kind}Precise`}
          checked={precise}
          onCheckedChange={(checked) => {
            setPrecise(checked);
            onChange?.(combined(parts, checked, time));
          }}
        />
        {t("editor.includeTime")}
      </Label>
      <div className="inline-flex max-w-full items-center gap-1">
        {layout.map(({ type, value }, index) => {
          if (type !== "year" && type !== "month" && type !== "day")
            return (
              <span aria-hidden="true" key={index}>
                {value}
              </span>
            );
          const year = type === "year";
          return (
            <Input
              key={type}
              id={`${kind}-${type}`}
              aria-label={`${label} · ${t(`editor.${type}`)}`}
              inputMode="numeric"
              autoComplete="off"
              pattern={year ? "[0-9]{4}" : "[0-9]{1,2}"}
              maxLength={year ? 4 : 2}
              required
              placeholder={t(`editor.${type}`)}
              className={
                year
                  ? "w-20 border-input bg-background px-2"
                  : "w-14 border-input bg-background px-2"
              }
              value={parts[type]}
              onChange={(e) => {
                const updated = { ...parts, [type]: e.target.value };
                setParts(updated);
                onChange?.(combined(updated, precise, time));
              }}
            />
          );
        })}
      </div>
      {precise && (
        <Input
          className="border-input bg-background px-2"
          aria-label={`${label} · ${t("editor.time")}`}
          type="time"
          step="1"
          value={time}
          required
          onChange={(e) => {
            setTime(e.target.value);
            onChange?.(combined(parts, true, e.target.value));
          }}
        />
      )}
      <input name={kind} type="hidden" value={combined(parts, precise, time)} />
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
    if (!start) return new Date();
    try {
      return toZoned(parseDateTime(start.includes("T") ? start : `${start}T12:00`), zone).toDate();
    } catch {
      // The user may still be typing a partial or invalid local date.
      return new Date();
    }
  }, [start, zone]);
  return (
    <section className="grid gap-5 border-t pt-6">
      <h2>{t("editor.schedule")}</h2>
      <TimeZoneMenu zone={zone} onChange={onZoneChange} reference={reference} />
      <div className="grid gap-5 @lg/editor:grid-cols-2">
        <DateField kind="start" endpoint={initial?.start} zone={zone} onChange={setStart} />
        <DateField kind="end" endpoint={initial?.end} zone={zone} />
      </div>
    </section>
  );
}
