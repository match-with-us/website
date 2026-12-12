import IconAlertOctagon from "@tabler/icons-react/icons/IconAlertOctagon";
import IconAlertTriangle from "@tabler/icons-react/icons/IconAlertTriangle";
import IconBulb from "@tabler/icons-react/icons/IconBulb";
import IconInfoCircle from "@tabler/icons-react/icons/IconInfoCircle";
import IconMessageExclamation from "@tabler/icons-react/icons/IconMessageExclamation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLocale } from "@/lib/locale";
import { alertTypes, remarkAlerts } from "./markdown/alerts";

const alerts = {
  note: [IconInfoCircle, "text-chart-5 dark:text-chart-2"],
  tip: [IconBulb, "text-chart-4 dark:text-chart-1"],
  important: [IconMessageExclamation, "text-foreground"],
  warning: [IconAlertTriangle, "text-link"],
  caution: [IconAlertOctagon, "text-destructive"],
} as const;

export function Markdown({ text }: { text: string }) {
  const { t } = useLocale();
  return (
    <article className="typeset min-w-0 [overflow-wrap:anywhere]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkAlerts]}
        skipHtml
        components={{
          aside: ({ node, children }) => {
            const type = alertTypes.find((kind) => kind === node?.properties["data-alert"]);
            if (!type) return <aside>{children}</aside>;
            const [Icon, color] = alerts[type];
            const label = t(`alerts.${type}`);
            return (
              <aside
                role="note"
                aria-label={label}
                data-alert={type}
                className={`mt-(--typeset-flow) border-s-4 border-current px-4 py-2 first:mt-0 ${color}`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  <Icon aria-hidden="true" className="size-5" />
                  {label}
                </div>
                <div className="text-foreground [&>:first-child]:mt-2">{children}</div>
              </aside>
            );
          },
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
