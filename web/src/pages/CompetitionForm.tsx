import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconTrash from "@tabler/icons-react/icons/IconTrash";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { ErrorNotice, Loading, Page, PageTitle } from "@/components/common";
import { MarkdownEditor } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  api,
  type Competition,
  type CompetitionInput,
  type Dimension,
  type Endpoint,
  useMe,
  useResource,
} from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone, endpointInput, makeEndpoint } from "@/lib/time";

function DateField({
  kind,
  endpoint,
  zone,
}: {
  kind: "start" | "end";
  endpoint?: Endpoint;
  zone: string;
}) {
  const { t } = useLocale();
  const [precise, setPrecise] = useState(!!endpoint && "at" in endpoint);
  const [value, setValue] = useState(() => endpointInput(endpoint, zone));
  const label = kind === "start" ? t("editor.start") : t("editor.end");
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <Label htmlFor={`${kind}-precise`}>
        <Checkbox
          id={`${kind}-precise`}
          name={`${kind}Precise`}
          checked={precise}
          onCheckedChange={(checked) => {
            setPrecise(checked);
            setValue(checked && value ? `${value.slice(0, 10)}T00:00` : value.slice(0, 10));
          }}
        />
        {t("editor.includeTime")}
      </Label>
      <Input
        aria-label={label}
        type={precise ? "datetime-local" : "date"}
        step={precise ? "1" : undefined}
        name={kind}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        required
      />
    </fieldset>
  );
}
function Editor({ initial }: { initial?: Competition }) {
  const { localized, t } = useLocale();
  const dims = useResource<Dimension[]>("/tags");
  const [sources, setSources] = useState(
    () => initial?.sources.map((s, i) => ({ ...s, key: i })) ?? [{ url: "", label: "", key: 0 }],
  );
  const [notes, setNotes] = useState(initial?.notes || "");
  const [validation, setValidation] = useState<
    "editor.requiredTags" | "editor.invalidTime" | "editor.invalidLinks" | null
  >(null);
  const [zone, setZone] = useState(initial?.timezone || calendarZone);
  const [zoneOptions] = useState(() =>
    Array.from(
      new Set([
        initial?.timezone || calendarZone,
        calendarZone,
        "UTC",
        ...Intl.supportedValuesOf("timeZone"),
      ]),
    ),
  );
  const save = useMutation({
    mutationFn: (body: CompetitionInput) =>
      api<Competition>(
        initial ? `/competitions/${initial.id}` : "/competitions",
        initial ? "PUT" : "POST",
        body,
      ),
    onSuccess: (c) => location.assign(`/competition/${c.id}`),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const get = (k: string) => String(values.get(k) ?? "").trim();
    const tags: CompetitionInput["tags"] = { discipline: [], type: [] };
    for (const dimension of dims.data ?? []) {
      if (dimension.key === "status") continue;
      tags[dimension.key] = values.getAll(`tag-${dimension.key}`).map(String);
      if (
        (dimension.key === "type" || dimension.key === "discipline") &&
        !tags[dimension.key].length
      ) {
        setValidation("editor.requiredTags");
        return;
      }
    }
    let start: Endpoint, end: Endpoint;
    try {
      start = makeEndpoint(get("start"), values.has("startPrecise"), zone);
      end = makeEndpoint(get("end"), values.has("endPrecise"), zone);
    } catch {
      setValidation("editor.invalidTime");
      return;
    }
    const links = sources.map((s) => ({
      url: get(`source-${s.key}`),
      label: get(`label-${s.key}`),
    }));
    if (
      ![...links.map((s) => s.url), get("registrationUrl")]
        .filter(Boolean)
        .every((u) => /^https?:\/\//i.test(u))
    ) {
      setValidation("editor.invalidLinks");
      return;
    }
    setValidation(null);
    save.mutate({
      title: get("title"),
      summary: get("summary"),
      organizer: get("organizer"),
      registrationUrl: get("registrationUrl"),
      notes,
      timezone: zone,
      start,
      end,
      sources: links,
      tags,
    });
  }
  return (
    <Page className="max-w-4xl">
      <a
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        href={initial ? `/competition/${initial.id}` : "/competition"}
      >
        <IconArrowLeft size={16} />
        {t("editor.back")}
      </a>
      <PageTitle title={initial ? t("editor.edit") : t("editor.create")} />
      <form className="space-y-8" onSubmit={submit}>
        <section className="grid gap-5 border-t pt-6">
          <h2>{t("editor.information")}</h2>
          <Field>
            <FieldLabel htmlFor="title">{t("editor.title")}</FieldLabel>
            <Input id="title" name="title" defaultValue={initial?.title} required maxLength={200} />
          </Field>
          <Field>
            <FieldLabel htmlFor="summary">{t("editor.summary")}</FieldLabel>
            <Textarea
              id="summary"
              name="summary"
              rows={3}
              defaultValue={initial?.summary}
              required
              maxLength={2000}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="organizer">{t("editor.organizer")}</FieldLabel>
            <Input
              id="organizer"
              name="organizer"
              defaultValue={initial?.organizer}
              required
              maxLength={200}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="registrationUrl">{t("editor.registration")}</FieldLabel>
            <Input
              type="url"
              id="registrationUrl"
              name="registrationUrl"
              defaultValue={initial?.registrationUrl}
              placeholder="https://"
            />
          </Field>
        </section>
        <section className="grid gap-5 border-t pt-6">
          <h2>{t("editor.schedule")}</h2>
          <Field>
            <FieldLabel htmlFor="event-zone">{t("editor.timeZone")}</FieldLabel>
            <Combobox
              items={zoneOptions}
              value={zone}
              onValueChange={(next) => {
                if (next) setZone(next);
              }}
            >
              <ComboboxInput id="event-zone" aria-label={t("editor.timeZone")} />
              <ComboboxContent>
                <ComboboxEmpty>{t("editor.emptyTimeZones")}</ComboboxEmpty>
                <ComboboxList>
                  {(z: string) => (
                    <ComboboxItem key={z} value={z}>
                      {z}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <DateField kind="start" zone={zone} endpoint={initial?.start} />
            <DateField kind="end" zone={zone} endpoint={initial?.end} />
          </div>
        </section>
        <section className="grid gap-5 border-t pt-6">
          <h2>{t("editor.classification")}</h2>
          {dims.error ? (
            <ErrorNotice error={dims.error} />
          ) : (
            dims.data
              ?.filter((d) => d.key !== "status")
              .map((d) => (
                <fieldset className="space-y-3 [&_legend]:mb-2 [&_legend]:font-medium" key={d.key}>
                  <legend>{localized(d.nameZh, d.nameEn)}</legend>
                  <div className="flex flex-wrap gap-4">
                    {d.tags.map((tag) => (
                      <Label key={tag.key} htmlFor={`tag-${d.key}-${tag.key}`}>
                        <Checkbox
                          id={`tag-${d.key}-${tag.key}`}
                          name={`tag-${d.key}`}
                          value={tag.key}
                          defaultChecked={initial?.tags[d.key]?.includes(tag.key)}
                        />
                        {localized(tag.nameZh, tag.nameEn)}
                      </Label>
                    ))}
                  </div>
                </fieldset>
              ))
          )}
        </section>
        <section className="grid gap-5 border-t pt-6">
          <h2>{t("editor.sources")}</h2>
          {sources.map((s, i) => (
            <div
              className="grid gap-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-end"
              key={s.key}
            >
              <Field>
                <FieldLabel htmlFor={`source-${s.key}`}>
                  {i > 0 ? t("editor.sourceUrlNumbered", { number: i + 1 }) : t("editor.sourceUrl")}
                </FieldLabel>
                <Input
                  type="url"
                  id={`source-${s.key}`}
                  name={`source-${s.key}`}
                  required
                  defaultValue={s.url}
                  placeholder="https://"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`label-${s.key}`}>
                  {i > 0 ? t("editor.linkLabelNumbered", { number: i + 1 }) : t("editor.linkLabel")}
                </FieldLabel>
                <Input id={`label-${s.key}`} name={`label-${s.key}`} defaultValue={s.label} />
              </Field>
              {sources.length > 1 && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={t("editor.removeSource", { number: i + 1 })}
                  onClick={() => setSources(sources.filter((x) => x.key !== s.key))}
                >
                  <IconTrash />
                </Button>
              )}
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setSources([
                ...sources,
                { url: "", label: "", key: Math.max(...sources.map((s) => s.key)) + 1 },
              ])
            }
          >
            <IconPlus />
            {t("editor.addSource")}
          </Button>
        </section>
        <section className="grid gap-5 border-t pt-6">
          <h2>{t("editor.additional")}</h2>
          <MarkdownEditor value={notes} onChange={setNotes} />
        </section>
        {validation && (
          <p className="text-sm text-destructive" role="alert">
            {t(validation)}
          </p>
        )}
        {save.error && <ErrorNotice error={save.error} />}
        <Button type="submit" disabled={save.isPending || !dims.data}>
          {initial ? t("editor.save") : t("editor.publish")}
        </Button>
      </form>
    </Page>
  );
}
function EditExisting({ id }: { id: string }) {
  const { t } = useLocale();
  const me = useMe();
  const c = useResource<Competition>(`/competitions/${id}`);
  if (c.isPending) return <Loading />;
  if (c.error) return <ErrorNotice error={c.error} />;
  if (c.data.author.id !== me.data?.user?.id)
    return <p className="py-4 text-sm text-muted-foreground">{t("editor.authorOnly")}</p>;
  return <Editor initial={c.data} />;
}
export function CompetitionForm({ id }: { id?: string }) {
  return id ? <EditExisting id={id} /> : <Editor />;
}
