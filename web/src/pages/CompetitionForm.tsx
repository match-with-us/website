import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import { type FormEvent, useRef, useState } from "react";
import { ErrorNotice, Page, PageTitle } from "@/components/common";
import { HashtagField } from "@/components/Hashtags";
import { ImportHelp } from "@/components/ImportHelp";
import { MarkdownEditor, type NotesHandle } from "@/components/Markdown";
import { ScheduleFields } from "@/components/ScheduleFields";
import { SourceFields } from "@/components/SourceFields";
import { TagFields } from "@/components/TagFields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ApiError,
  api,
  type Competition,
  type CompetitionInput,
  type CompetitionSummary,
  type Dimension,
  useMe,
  useResource,
} from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { calendarZone, makeEndpoint } from "@/lib/time";

function PossibleMatches({ title }: { title: string }) {
  const { t } = useLocale();
  const query = new URLSearchParams({
    q: title,
    status: "upcoming,registration,ongoing,ended",
    view: "directory",
  });
  const entries = useResource<{ items: CompetitionSummary[] }>(`/competitions?${query}`);
  const matches = entries.data?.items
    .filter((item) => item.title.toLowerCase().includes(title.toLowerCase()))
    .slice(0, 3);
  if (!matches?.length) return null;
  return (
    <Alert role="note">
      <h2 className="text-base">{t("editor.possibleMatches")}</h2>
      <ul className="space-y-1 text-sm">
        {matches.map((item) => (
          <li key={item.id}>
            <a
              className="text-link underline [overflow-wrap:anywhere]"
              rel="noreferrer"
              target="_blank"
              href={`/competition/${item.id}`}
            >
              {item.title} · {item.organizer}
            </a>
          </li>
        ))}
      </ul>
    </Alert>
  );
}

export function CompetitionForm({ id, creationKey }: { id?: string; creationKey?: string }) {
  const viewer = useMe();
  const initialId = useRef(viewer.data?.user?.id);
  const [key] = useState(creationKey);
  const changed = viewer.data?.user?.id !== initialId.current;
  const cache = useQueryClient();
  const [initial] = useState(() =>
    id ? cache.getQueryData<Competition>([`/competitions/${id}`]) : undefined,
  );

  const { t } = useLocale();
  const dims = useResource<Dimension[]>("/tags");
  const notes = useRef<NotesHandle>(null);
  const [validation, setValidation] = useState<
    | "editor.range"
    | "editor.requiredTags"
    | "editor.invalidTime"
    | "editor.invalidLinks"
    | "editor.statusRequired"
    | "editor.empty"
    | null
  >(null);
  const [hashtags, setHashtags] = useState(initial?.hashtags ?? []);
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
          ...(initial ? { "If-Match": `"${initial.revision}"` } : { "Idempotency-Key": key ?? "" }),
        },
      ),
    onSuccess: (c) => location.assign(`/competition/${c.id}`),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changed || save.isPending || (id && !initial)) return;
    const published =
      initial?.published === true ||
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish";
    const values = new FormData(event.currentTarget);
    const get = (k: string) => String(values.get(k) ?? "").trim();
    const tags: CompetitionInput["tags"] = { discipline: [], type: [] };
    for (const dimension of dims.data ?? []) {
      if (dimension.key === "status") continue;
      tags[dimension.key] = values.getAll(`tag-${dimension.key}`).map(String);
      if (
        published &&
        (dimension.key === "type" || dimension.key === "discipline") &&
        !tags[dimension.key]?.length
      ) {
        setValidation("editor.requiredTags");
        return;
      }
    }
    const manualStatus = (get("manualStatus") || null) as CompetitionInput["manualStatus"];
    if (published && values.has("manualStatus") && !manualStatus) {
      setValidation("editor.statusRequired");
      return;
    }
    function read(kind: "start" | "end" | "registrationStart" | "registrationEnd") {
      const value = get(kind);
      return value
        ? makeEndpoint(value, zone, zone === initial?.timezone ? initial[kind] : undefined)
        : null;
    }
    let dates: Pick<Competition, "start" | "end" | "registrationStart" | "registrationEnd">;
    try {
      const start = read("start"),
        end = read("end");
      const registrationStart = read("registrationStart"),
        registrationEnd = read("registrationEnd");
      if (
        (start && end && Date.parse(start.at) >= Date.parse(end.at)) ||
        (registrationStart &&
          registrationEnd &&
          Date.parse(registrationStart.at) >= Date.parse(registrationEnd.at))
      ) {
        setValidation("editor.range");
        return;
      }
      dates = { start, end, registrationStart, registrationEnd };
    } catch {
      setValidation("editor.invalidTime");
      return;
    }
    const labels = values.getAll("sourceLabel");
    const links = values
      .getAll("sourceUrl")
      .map((url, i) => ({ url: String(url).trim(), label: String(labels[i] ?? "").trim() }))
      .filter((source) => source.url || source.label);
    if (
      ![...links.map((s) => s.url), get("registrationUrl")]
        .filter(Boolean)
        .every((u) => /^https?:\/\//i.test(u))
    ) {
      setValidation("editor.invalidLinks");
      return;
    }
    const pending = get("pendingHashtag");
    const body = {
      title: get("title"),
      summary: get("summary"),
      organizer: get("organizer"),
      registrationUrl: get("registrationUrl"),
      notes: notes.current?.read() ?? initial?.notes ?? "",
      timezone: zone,
      ...dates,
      sources: links,
      tags,
      hashtags: pending ? [...hashtags, pending] : hashtags,
      published,
      manualStatus,
    };
    if (
      !published &&
      !body.title &&
      !body.summary &&
      !body.organizer &&
      !body.registrationUrl &&
      !body.notes.trim() &&
      !body.hashtags.length &&
      !links.length &&
      !Object.values(dates).some(Boolean) &&
      !Object.values(tags).some((items) => items.length)
    ) {
      setValidation("editor.empty");
      return;
    }
    setValidation(null);
    save.mutate(body);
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
      {!initial && <ImportHelp />}
      {initial?.title && !initial.published && <PossibleMatches title={initial.title} />}
      {initial?.review && (
        <Alert role="note">
          <h2 className="text-base">{t("editor.review")}</h2>
          <AlertDescription className="whitespace-pre-wrap [overflow-wrap:anywhere]">
            {initial.review}
          </AlertDescription>
        </Alert>
      )}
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
          <HashtagField tags={hashtags} onChange={setHashtags} />
        </fieldset>
        <SourceFields initial={initial?.sources} />
        <section className="grid gap-5 border-t pt-6">
          <div className="space-y-2">
            <h2>{t("editor.additional")}</h2>
            <p className="text-sm text-muted-foreground">{t("editor.notesHint")}</p>
          </div>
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
        <fieldset
          disabled={!hydrated || changed || save.isPending || !dims.data}
          className="grid min-w-0 gap-3 border-t pt-5 @lg/editor:flex @lg/editor:flex-wrap @lg/editor:items-center"
        >
          {!initial?.published && (
            <>
              <p className="w-full text-sm text-muted-foreground">{t("editor.privateHint")}</p>
              <Button type="submit" value="private" variant="outline" formNoValidate>
                {t("editor.savePrivate")}
              </Button>
            </>
          )}
          <Button
            type="submit"
            value="publish"
            disabled={!!initial?.moderated && !initial.published}
          >
            {initial?.published ? t("editor.save") : t("editor.publish")}
          </Button>
        </fieldset>
      </form>
    </Page>
  );
}
