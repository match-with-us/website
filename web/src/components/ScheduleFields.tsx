import { parseDateTime, toZoned } from "@internationalized/date";
import IconChevronDown from "@tabler/icons-react/icons/IconChevronDown";
import { useMemo, useState } from "react";
import type { Competition } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone, endpointInput, formatZoneOffset, hasAutomaticStatus } from "@/lib/time";
import { Status } from "./EventRows";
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
  value,
  onChange,
}: {
  kind: TimeField;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useLocale();
  const [day, clock = "00:00:00"] = value.split("T");
  const label = t(`editor.${kind}`);
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-[1.15fr_1fr] gap-2">
        <Input
          id={`${kind}-date`}
          type="date"
          value={day}
          aria-label={label}
          onChange={(e) => onChange(e.target.value ? `${e.target.value}T${clock}` : "")}
        />
        <Input
          id={`${kind}-time`}
          type="time"
          step={1}
          required={!!day}
          disabled={!day}
          value={clock}
          aria-label={`${label} · ${t("editor.time")}`}
          onChange={(e) => onChange(`${day}T${e.target.value}`)}
        />
      </div>
      <input
        name={kind}
        type="hidden"
        value={day ? `${day}T${clock.length === 5 ? `${clock}:00` : clock}` : ""}
      />
    </fieldset>
  );
}

const timeFields = ["registrationStart", "registrationEnd", "start", "end"] as const;
type TimeField = (typeof timeFields)[number];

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
  const [dates, setDates] = useState(() => ({
    registrationStart: endpointInput(initial?.registrationStart, zone),
    registrationEnd: endpointInput(initial?.registrationEnd, zone),
    start: endpointInput(initial?.start, zone),
    end: endpointInput(initial?.end, zone),
  }));
  const [status, setStatus] = useState(initial?.manualStatus ?? null);
  const automatic = hasAutomaticStatus(dates);
  const reference = useMemo(() => {
    try {
      return toZoned(parseDateTime(dates.start || dates.registrationStart), zone).toDate();
    } catch {
      return new Date();
    }
  }, [dates.start, dates.registrationStart, zone]);
  return (
    <section className="grid gap-5 border-t pt-6">
      <div className="space-y-2">
        <h2>{t("editor.schedule")}</h2>
        <p className="text-sm text-muted-foreground">{t("editor.scheduleHint")}</p>
      </div>
      <TimeZoneField zone={zone} onChange={onZoneChange} reference={reference} />
      <div className="grid gap-5 @2xl/editor:grid-cols-2">
        {timeFields.map((kind) => (
          <DateField
            key={kind}
            kind={kind}
            value={dates[kind]}
            onChange={(value) => setDates((current) => ({ ...current, [kind]: value }))}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-l-2 border-link bg-muted/50 p-3">
        {!automatic && (
          <>
            <input type="hidden" name="manualStatus" value={status ?? ""} />
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={t("editor.manualStatus")}
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className="min-w-40 justify-between bg-background px-3 tracking-normal normal-case"
                  />
                }
              >
                {status ? <Status value={status} /> : t("editor.selectStatus")}
                <IconChevronDown aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuRadioGroup value={status ?? ""} onValueChange={setStatus}>
                  {(["upcoming", "registration", "ongoing", "ended"] as const).map((value) => (
                    <DropdownMenuRadioItem
                      key={value}
                      value={value}
                      label={t(`directory.${value}`)}
                      closeOnClick
                    >
                      <Status value={value} />
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
        <p className="min-w-36 flex-1 text-sm text-muted-foreground">
          {t(automatic ? "editor.automaticHint" : "editor.manualHint")}
        </p>
      </div>
    </section>
  );
}
