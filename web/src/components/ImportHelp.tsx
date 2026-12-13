import IconCheck from "@tabler/icons-react/icons/IconCheck";
import IconChevronDown from "@tabler/icons-react/icons/IconChevronDown";
import IconClipboard from "@tabler/icons-react/icons/IconClipboard";
import IconPlugConnected from "@tabler/icons-react/icons/IconPlugConnected";
import { useMatches } from "@tanstack/react-router";
import { useState } from "react";
import { useLocale } from "@/lib/locale";
import type { PageData } from "@/server/pages";
import { AppLink } from "./common";
import { Button } from "./ui/button";

export function useMcpUrl() {
  return useMatches({
    select: (matches) => (matches.at(-1)?.loaderData as PageData | undefined)?.mcpUrl,
  });
}

export function ImportHelp() {
  const url = useMcpUrl();
  const { t } = useLocale();
  const [copied, setCopied] = useState<"copy" | "example" | null>(null);
  const [fallback, setFallback] = useState("");
  if (!url) return null;
  async function copy(kind: "copy" | "example", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setFallback("");
    } catch {
      setCopied(null);
      setFallback(text);
    }
  }
  return (
    <details className="group/import min-w-0 border bg-card text-card-foreground open:border-foreground open:shadow-offset">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 font-semibold hover:bg-muted focus-visible:outline-ring">
        <IconPlugConnected className="text-link" size={20} />
        {t("imports.title")}
        <IconChevronDown
          className="ml-auto motion-safe:transition-transform group-open/import:rotate-180"
          size={16}
        />
      </summary>
      <div className="space-y-4 border-t p-4 text-sm sm:p-6">
        <p>{t("imports.setup")}</p>
        <div className="flex flex-wrap items-center gap-2 bg-muted p-2">
          <code className="mr-auto break-all px-2">{url}</code>
          <Button type="button" size="sm" variant="outline" onClick={() => copy("copy", url)}>
            {copied === "copy" ? <IconCheck /> : <IconClipboard />}
            {t(copied === "copy" ? "imports.copied" : "imports.copy")}
          </Button>
        </div>
        <p>{t("imports.use")}</p>
        <p className="text-muted-foreground">{t("imports.risk")}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="button" size="sm" onClick={() => copy("example", t("imports.prompt"))}>
            {copied === "example" ? <IconCheck /> : <IconClipboard />}
            {t(copied === "example" ? "imports.copied" : "imports.example")}
          </Button>
          <AppLink
            href="/settings/security"
            className="text-link underline-offset-4 hover:underline"
          >
            {t("imports.manage")}
          </AppLink>
        </div>
        {fallback && (
          <p role="status" className="select-all bg-muted p-3 break-words">
            {fallback}
          </p>
        )}
      </div>
    </details>
  );
}
