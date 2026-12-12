import IconAlertCircle from "@tabler/icons-react/icons/IconAlertCircle";
import IconLoader2 from "@tabler/icons-react/icons/IconLoader2";
import { Link } from "@tanstack/react-router";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { parseSearch } from "@/lib/search";
import { Alert, AlertDescription } from "./ui/alert";
import { buttonVariants } from "./ui/button";

export function AppLink({ href, className, ...props }: ComponentProps<"a"> & { href: string }) {
  if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/api/")) {
    return <a href={href} className={cn(className)} {...props} />;
  }
  const [path, hash] = href.split("#", 2);
  const [to, query] = path.split("?", 2);
  return (
    <Link
      to={to}
      hash={hash}
      search={parseSearch(query ?? "")}
      activeProps={{}}
      className={cn(className)}
      {...props}
    />
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <AppLink
      href="/"
      className="inline-flex items-center gap-1.5 whitespace-nowrap font-serif text-sm font-semibold min-[360px]:text-base sm:gap-2 sm:text-xl"
      aria-label="Match with Us"
    >
      <svg
        viewBox="0 0 36 24"
        className="w-7 shrink-0 sm:w-8"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          className="text-primary dark:text-sidebar-primary"
          d="M0 23 6 1h6l2.5 10L23 1h7l-6 22h-6l3.3-12.3L12 21 9.4 11 6 23Z"
        />
        <circle cx="32" cy="20" r="3" />
      </svg>
      <span
        className={
          compact ? "hidden @sm:inline group-data-[state=expanded]/sidebar:inline" : undefined
        }
      >
        Match with Us
      </span>
    </AppLink>
  );
}
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-xs font-semibold tracking-wider text-link uppercase before:h-0.5 before:w-8 before:bg-current sm:text-sm">
      {children}
    </p>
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
    <AppLink
      href={href}
      className={cn(
        buttonVariants({ variant: variant ?? (primary ? "default" : "outline"), size }),
      )}
    >
      {children}
    </AppLink>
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
