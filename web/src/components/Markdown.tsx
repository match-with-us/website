import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLocale } from "@/lib/locale";
import { Textarea } from "./ui/textarea";
export function Markdown({ text }: { text: string }) {
  return (
    <article className="typeset">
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
    <div className="markdown-editor">
      <div className="field">
        <label htmlFor="competition-notes">{t("Markdown 备注", "Markdown notes")}</label>
        <Textarea
          id="competition-notes"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={10}
        />
      </div>
      <section aria-label={t("预览", "Preview")}>
        <strong>{t("预览", "Preview")}</strong>
        {value ? (
          <Markdown text={value} />
        ) : (
          <p className="muted">{t("备注预览会显示在这里。", "Your notes preview appears here.")}</p>
        )}
      </section>
    </div>
  );
}
