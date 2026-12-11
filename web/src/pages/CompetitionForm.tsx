import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { ErrorNotice, Loading, Page, PageTitle } from "@/components/common";
import { MarkdownEditor, type NotesHandle } from "@/components/Markdown";
import { ScheduleFields } from "@/components/ScheduleFields";
import { SourceFields } from "@/components/SourceFields";
import { TagFields } from "@/components/TagFields";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
import { calendarZone, makeEndpoint } from "@/lib/time";

function Editor({ initial }: { initial?: Competition }) {
  const { t } = useLocale();
  const dims = useResource<Dimension[]>("/tags");
  const notes = useRef<NotesHandle>(null);
  const [validation, setValidation] = useState<
    "editor.requiredTags" | "editor.invalidTime" | "editor.invalidLinks" | null
  >(null);
  const [zone, setZone] = useState(initial?.timezone || calendarZone);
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
    const labels = values.getAll("sourceLabel");
    const links = values
      .getAll("sourceUrl")
      .map((url, i) => ({ url: String(url).trim(), label: String(labels[i] ?? "").trim() }));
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
      notes: notes.current?.read() ?? initial?.notes ?? "",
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
      <form
        className="@container/editor space-y-8 [&_[data-slot=input]]:border-input [&_[data-slot=input]]:bg-background [&_[data-slot=input]]:px-3 [&_textarea]:border-input [&_textarea]:bg-background [&_textarea]:px-3"
        onSubmit={submit}
      >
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
        <ScheduleFields initial={initial} zone={zone} onZoneChange={setZone} />
        <fieldset className="min-w-0 space-y-5 border p-4">
          <legend className="px-2 font-serif text-xl font-semibold">
            {t("editor.classification")}
          </legend>
          {dims.error ? (
            <ErrorNotice error={dims.error} />
          ) : (
            dims.data
              ?.filter((d) => d.key !== "status")
              .map((d) => (
                <TagFields key={d.key} dimension={d} selected={initial?.tags[d.key] ?? []} />
              ))
          )}
        </fieldset>
        <SourceFields initial={initial?.sources} />
        <section className="grid gap-5 border-t pt-6">
          <h2>{t("editor.additional")}</h2>
          <MarkdownEditor ref={notes} initialValue={initial?.notes ?? ""} />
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
