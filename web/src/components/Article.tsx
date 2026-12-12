import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLocale } from "@/lib/locale";

export function Markdown({ text }: { text: string }) {
  const { t } = useLocale();
  return (
    <article className="typeset min-w-0 [overflow-wrap:anywhere]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          table: ({ children }) => (
            // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users can scroll a wide table horizontally.
            <section className="typeset-scroll" aria-label={t("detail.notes")} tabIndex={0}>
              <table>{children}</table>
            </section>
          ),
          img: ({ src, alt }) =>
            typeof src === "string" && /^https?:\/\//i.test(src) && URL.canParse(src) ? (
              <a href={src} rel="noreferrer">
                {alt || t("detail.notes")} ↗ {new URL(src).host}
              </a>
            ) : (
              <span>{alt}</span>
            ),
          a: ({ href, children }) => (
            <a href={href || undefined} rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </article>
  );
}
