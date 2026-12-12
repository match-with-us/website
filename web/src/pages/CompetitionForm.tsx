import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { ErrorNotice, Page, PageTitle } from "@/components/common";
import { MarkdownEditor, type NotesHandle } from "@/components/Markdown";
import { ScheduleFields } from "@/components/ScheduleFields";
import { SourceFields } from "@/components/SourceFields";
import { TagFields } from "@/components/TagFields";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ApiError,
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

export function CompetitionForm({ id, draftId }: { id?: string; draftId?: string }) {
  const viewer = useMe();
  const initialId = useRef(viewer.data?.user?.id);
  const [creationKey] = useState(draftId);
  const changed = viewer.data?.user?.id !== initialId.current;
  const cache = useQueryClient();
  const [initial] = useState(() =>
    id ? cache.getQueryData<Competition>([`/competitions/${id}`]) : undefined,
  );

  const { t } = useLocale();
  const dims = useResource<Dimension[]>("/tags");
  const notes = useRef<NotesHandle>(null);
  const [validation, setValidation] = useState<
    "editor.range" | "editor.requiredTags" | "editor.invalidTime" | "editor.invalidLinks" | null
  >(null);
  const [zone, setZone] = useState(initial?.timezone || calendarZone);
  const hydrated = useHydrated();
  const save = useMutation({
    mutationFn: (body: CompetitionInput) =>
      api<Competition>(
        initial ? `/competitions/${initial.id}` : "/competitions",
        initial ? "PUT" : "POST",
        body,
        {
          "X-Match-User": initialId.current ?? "",
          ...(initial
            ? { "If-Match": `"${initial.revision}"` }
            : { "Idempotency-Key": creationKey ?? "" }),
        },
      ),
    onSuccess: (c) => location.assign(`/competition/${c.id}`),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changed || save.isPending || (id && !initial)) return;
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
      start = makeEndpoint(
        get("start"),
        zone,
        zone === initial?.timezone ? initial.start : undefined,
      );
      end = makeEndpoint(get("end"), zone, zone === initial?.timezone ? initial.end : undefined);
      if (Date.parse(start.at) >= Date.parse(end.at)) {
        setValidation("editor.range");
        return;
      }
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
      <form method="post" className="@container/editor space-y-8" onSubmit={submit}>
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
              maxLength={4096}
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
          {dims.error && <ErrorNotice error={dims.error} />}
          {dims.data
            ?.filter((d) => d.key !== "status")
            .map((d) => (
              <TagFields key={d.key} dimension={d} selected={initial?.tags[d.key] ?? []} />
            ))}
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
        {changed || (save.error instanceof ApiError && save.error.message === "account_changed") ? (
          <p className="text-destructive" role="alert">
            {t("editor.accountChanged")}
          </p>
        ) : initial && save.error instanceof ApiError && save.error.status === 409 ? (
          <p className="text-destructive" role="alert">
            {t("editor.stale")}{" "}
            <a
              className="underline"
              href={`/competition/${initial.id}`}
              target="_blank"
              rel="noreferrer"
            >
              {t("editor.openLatest")}
            </a>
          </p>
        ) : (
          save.error && <ErrorNotice error={save.error} />
        )}
        <Button type="submit" disabled={!hydrated || changed || save.isPending || !dims.data}>
          {initial ? t("editor.save") : t("editor.publish")}
        </Button>
      </form>
    </Page>
  );
}
