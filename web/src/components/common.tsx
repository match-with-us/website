import IconAlertCircle from "@tabler/icons-react/icons/IconAlertCircle";
import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCompass from "@tabler/icons-react/icons/IconCompass";
import IconLoader2 from "@tabler/icons-react/icons/IconLoader2";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { Alert, AlertDescription } from "./ui/alert";
import { buttonVariants } from "./ui/button";
export function Brand() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2 whitespace-nowrap font-serif text-base sm:text-xl font-semibold tracking-tight"
      aria-label="Match with Us"
    >
      <span className="grid size-7 place-items-center bg-primary text-primary-foreground [&>svg]:size-5">
        <IconCompass aria-hidden="true" />
      </span>
      <span>Match with Us</span>
    </Link>
  );
}
export function ActionLink({
  href,
  children,
  primary = false,
  size = "default",
}: {
  href: string;
  children: ReactNode;
  primary?: boolean;
  size?: "default" | "sm";
}) {
  return (
    <a href={href} className={buttonVariants({ variant: primary ? "default" : "outline", size })}>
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
    <div className="flex flex-col justify-between gap-4 pb-4 sm:flex-row sm:items-end">
      <div>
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
