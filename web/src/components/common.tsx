import { IconAlertCircle, IconArrowUpRight, IconCompass, IconLoader2 } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { buttonVariants } from "./ui/button";
export function Brand() {
  return (
    <a href="/" className="brand" aria-label="Match with Us">
      <span className="brand-mark">
        <IconCompass aria-hidden="true" />
      </span>
      <span>Match with Us</span>
    </a>
  );
}
export function ActionLink({
  href,
  children,
  primary = false,
}: {
  href: string;
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <a href={href} className={buttonVariants({ variant: primary ? "default" : "outline" })}>
      {children}
    </a>
  );
}
export function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="inline-link" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <IconArrowUpRight size={15} />
    </a>
  );
}
export function Loading() {
  const { t } = useLocale();
  return (
    <p role="status" className="notice">
      <IconLoader2 size={18} className="spin" />
      {t("加载中…", "Loading…")}
    </p>
  );
}
export function ErrorNotice({ error }: { error: unknown }) {
  const { t } = useLocale();
  const status = error instanceof ApiError ? error.status : 0;
  const msg =
    status === 401
      ? t("请登录后重试。", "Sign in to continue.")
      : status === 403
        ? t("你没有执行此操作的权限。", "You do not have permission to do that.")
        : status === 404
          ? t("内容已移除或不存在。", "This content is unavailable.")
          : status === 409
            ? t(
                "内容发生冲突，请检查后重试。",
                "There is a conflict. Check your entries and try again.",
              )
            : status === 400 || status === 422
              ? t("请检查必填项、链接和时间。", "Check the required fields, links and dates.")
              : t(
                  "暂时无法完成请求，请稍后重试。",
                  "The request could not be completed. Please try again.",
                );
  return (
    <p role="alert" className="notice error">
      <IconAlertCircle size={18} />
      {msg}
    </p>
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
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
