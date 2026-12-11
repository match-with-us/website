import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Field, FieldLabel } from "@/components/ui/field";
import { useLocale } from "@/lib/locale";
import { Textarea } from "./ui/textarea";
export function Markdown({ text }: { text: string }) {
  return (
    <article className="typeset break-words">
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml>
        {text}
      </ReactMarkdown>
    </article>
  );
}
export function MarkdownEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useLocale();
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field>
        <FieldLabel htmlFor="competition-notes">{t("markdown.notes")}</FieldLabel>
        <Textarea
          id="competition-notes"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={10}
        />
      </Field>
      <section className="min-w-0 overflow-auto border p-4" aria-label={t("markdown.preview")}>
        <strong>{t("markdown.preview")}</strong>
        {value ? (
          <Markdown text={value} />
        ) : (
          <p className="text-muted-foreground">{t("markdown.placeholder")}</p>
        )}
      </section>
    </div>
  );
}
