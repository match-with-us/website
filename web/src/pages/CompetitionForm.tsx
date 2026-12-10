import { IconArrowLeft, IconPlus, IconTrash } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { ErrorNotice, Loading, PageTitle } from "@/components/common";
import { MarkdownEditor } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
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
  const label = kind === "start" ? t("开始日期", "Start date") : t("结束日期", "End date");
  return (
    <fieldset className="date-field">
      <legend>{label}</legend>
      <label className="checkline">
        <input
          type="checkbox"
          name={`${kind}Precise`}
          checked={precise}
          onChange={(e) => {
            setPrecise(e.target.checked);
            setValue(
              e.target.checked && value ? `${value.slice(0, 10)}T00:00` : value.slice(0, 10),
            );
          }}
        />
        {t("指定时刻", "Include time")}
      </label>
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
  const { t } = useLocale();
  const dims = useResource<Dimension[]>("/tags");
  const [sources, setSources] = useState(
    () => initial?.sources.map((s, i) => ({ ...s, key: i })) ?? [{ url: "", label: "", key: 0 }],
  );
  const [notes, setNotes] = useState(initial?.notes || "");
  const [validation, setValidation] = useState("");
  const [zone, setZone] = useState(initial?.timezone || calendarZone);
  const zoneOptions = Array.from(
    new Set([calendarZone, "UTC", ...Intl.supportedValuesOf("timeZone")]),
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
        setValidation(
          t(
            "请为每个必选维度选择至少一个标签。",
            "Select at least one discipline and competition type.",
          ),
        );
        return;
      }
    }
    let start: Endpoint, end: Endpoint;
    try {
      start = makeEndpoint(get("start"), values.has("startPrecise"), zone);
      end = makeEndpoint(get("end"), values.has("endPrecise"), zone);
    } catch {
      setValidation(
        t(
          "该时区内的时间不存在或有歧义，请重新选择。",
          "This local time is missing or ambiguous in the selected zone. Choose another time.",
        ),
      );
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
      setValidation(t("请填写 HTTP 或 HTTPS 链接。", "Enter HTTP or HTTPS links."));
      return;
    }
    setValidation("");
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
    <div className="page form-page">
      <a className="back" href={initial ? `/competition/${initial.id}` : "/competition"}>
        <IconArrowLeft size={16} />
        {t("返回", "Back")}
      </a>
      <PageTitle
        title={initial ? t("编辑赛事", "Edit competition") : t("创建赛事", "Create competition")}
      />
      <form className="editor-form" onSubmit={submit}>
        <section>
          <h2>{t("赛事信息", "Competition information")}</h2>
          <label htmlFor="title">
            {t("赛事名称", "Title")}
            <Input id="title" name="title" defaultValue={initial?.title} required maxLength={200} />
          </label>
          <div className="field">
            <label htmlFor="summary">{t("简短摘要", "Summary")}</label>
            <Textarea
              id="summary"
              name="summary"
              rows={3}
              defaultValue={initial?.summary}
              required
              maxLength={2000}
            />
          </div>
          <label htmlFor="organizer">
            {t("主办方", "Organizer")}
            <Input
              id="organizer"
              name="organizer"
              defaultValue={initial?.organizer}
              required
              maxLength={200}
            />
          </label>
          <label htmlFor="registrationUrl">
            {t("报名链接", "Registration URL")}
            <Input
              type="url"
              id="registrationUrl"
              name="registrationUrl"
              defaultValue={initial?.registrationUrl}
              placeholder="https://"
            />
          </label>
        </section>
        <section>
          <h2>{t("正式赛期", "Competition schedule")}</h2>
          <div className="field">
            <label htmlFor="event-zone">{t("赛事时区", "Event time zone")}</label>
            <select id="event-zone" value={zone} onChange={(e) => setZone(e.target.value)}>
              {zoneOptions.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </div>
          <div className="form-pair">
            <DateField kind="start" zone={zone} endpoint={initial?.start} />
            <DateField kind="end" zone={zone} endpoint={initial?.end} />
          </div>
        </section>
        <section>
          <h2>{t("分类标签", "Classification")}</h2>
          {dims.error ? (
            <ErrorNotice error={dims.error} />
          ) : (
            dims.data
              ?.filter((d) => d.key !== "status")
              .map((d) => (
                <fieldset className="tag-field" key={d.key}>
                  <legend>{t(d.nameZh, d.nameEn)}</legend>
                  <div>
                    {d.tags.map((tag) => (
                      <label key={tag.key}>
                        <input
                          type="checkbox"
                          name={`tag-${d.key}`}
                          value={tag.key}
                          defaultChecked={initial?.tags[d.key]?.includes(tag.key)}
                        />
                        {t(tag.nameZh, tag.nameEn)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))
          )}
        </section>
        <section>
          <h2>{t("信息来源", "Sources")}</h2>
          {sources.map((s, i) => (
            <div className="source-editor" key={s.key}>
              <label htmlFor={`source-${s.key}`}>
                {t("来源链接", "Source URL")}
                {i > 0 ? ` ${i + 1}` : ""}
                <Input
                  type="url"
                  id={`source-${s.key}`}
                  name={`source-${s.key}`}
                  required
                  defaultValue={s.url}
                  placeholder="https://"
                />
              </label>
              <label htmlFor={`label-${s.key}`}>
                {t("链接名称", "Link label")}
                {i > 0 ? ` ${i + 1}` : ""}
                <Input id={`label-${s.key}`} name={`label-${s.key}`} defaultValue={s.label} />
              </label>
              {sources.length > 1 && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={`${t("移除来源", "Remove source")} ${i + 1}`}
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
            {t("添加来源", "Add source")}
          </Button>
        </section>
        <section>
          <h2>{t("补充信息", "Additional information")}</h2>
          <MarkdownEditor value={notes} onChange={setNotes} />
        </section>
        {validation && (
          <p className="error" role="alert">
            {validation}
          </p>
        )}
        {save.error && <ErrorNotice error={save.error} />}
        <Button type="submit" disabled={save.isPending || !dims.data}>
          {initial ? t("保存修改", "Save changes") : t("发布赛事", "Publish competition")}
        </Button>
      </form>
    </div>
  );
}
function EditExisting({ id }: { id: string }) {
  const { t } = useLocale();
  const me = useMe();
  const c = useResource<Competition>(`/competitions/${id}`);
  if (c.isPending) return <Loading />;
  if (c.error) return <ErrorNotice error={c.error} />;
  if (c.data.author.id !== me.data?.user?.id)
    return (
      <p className="notice">
        {t("仅上传者可编辑此赛事。", "Only the author can edit this competition.")}
      </p>
    );
  return <Editor initial={c.data} />;
}
export function CompetitionForm({ id }: { id?: string }) {
  return id ? <EditExisting id={id} /> : <Editor />;
}
