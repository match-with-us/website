import IconAlertCircle from "@tabler/icons-react/icons/IconAlertCircle";
import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCompass from "@tabler/icons-react/icons/IconCompass";
import IconLoader2 from "@tabler/icons-react/icons/IconLoader2";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { Alert, AlertDescription } from "./ui/alert";
import { buttonVariants } from "./ui/button";
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a
      href="/"
      className="inline-flex items-center gap-2 whitespace-nowrap font-serif text-base sm:text-xl font-semibold"
      aria-label="Match with Us"
    >
      <span className="grid size-7 place-items-center bg-primary text-primary-foreground [&>svg]:size-5">
        <IconCompass aria-hidden="true" />
      </span>
      <span className={compact ? "hidden @sm:inline" : undefined}>Match with Us</span>
    </a>
  );
}
export function ActionLink({
  href,
  children,
  primary = false,
  variant,
  size = "default",
}: {
  href: string;
  children: ReactNode;
  primary?: boolean;
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
}) {
  return (
    <a
      href={href}
      className={cn(
        buttonVariants({ variant: variant ?? (primary ? "default" : "outline"), size }),
      )}
    >
      {children}
    </a>
  );
}
export function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      className="inline-flex items-center gap-1.5 break-all text-primary underline-offset-4 hover:underline"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <IconArrowUpRight size={15} />
    </a>
  );
}
export function Loading() {
  const { t } = useLocale();
  return (
    <p role="status" className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
      <IconLoader2 size={18} className="motion-safe:animate-spin" />
      {t("common.loading")}
    </p>
  );
}
export function ErrorNotice({ error }: { error: unknown }) {
  const { t } = useLocale();
  const status = error instanceof ApiError ? error.status : 0;
  const msg =
    status === 401
      ? t("common.signIn")
      : status === 403
        ? t("common.forbidden")
        : status === 404
          ? t("common.unavailable")
          : status === 409
            ? t("common.conflict")
            : status === 400 || status === 422
              ? t("common.invalid")
              : t("common.retry");
  return (
    <Alert variant="destructive">
      <IconAlertCircle size={18} />
      <AlertDescription>{msg}</AlertDescription>
    </Alert>
  );
}
export function PageTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 pb-4 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="min-w-0 sm:flex-1 sm:basis-xs">
        <h1>{title}</h1>
        {description && <p className="mt-3 max-w-prose text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn("mx-auto w-full max-w-7xl space-y-6 px-5 py-8 lg:px-10 lg:py-12", className)}
    >
      {children}
    </div>
  );
}

export function ErrorPage({ status, code = status }: { status: number; code?: string | number }) {
  const { t } = useLocale();
  const titles = {
    400: t("common.badRequest"),
    403: t("common.accessDenied"),
    404: t("common.notFound"),
  };
  const descriptions = {
    400: t("common.checkLink"),
    403: t("common.forbidden"),
    404: t("common.unavailable"),
  };
  const specific = status === 400 || status === 403 || status === 404 ? status : undefined;
  return (
    <Page className="grid min-h-[55svh] place-content-center text-center">
      <div className="mx-auto max-w-lg space-y-4">
        <p className="font-mono text-sm text-muted-foreground">{code}</p>
        <h1>{specific ? titles[specific] : t("common.serviceError")}</h1>
        <p className="text-muted-foreground">
          {specific ? descriptions[specific] : t("common.retry")}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {(status === 400 || status === 404) && (
            <ActionLink href="/competition" primary>
              {t("account.browseCompetitions")}
            </ActionLink>
          )}
          {status >= 500 && (
            <ActionLink href="" primary>
              {t("common.retryAction")}
            </ActionLink>
          )}
          <ActionLink href="/">{t("common.returnHome")}</ActionLink>
        </div>
      </div>
    </Page>
  );
}
