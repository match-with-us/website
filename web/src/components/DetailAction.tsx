import IconBookmark from "@tabler/icons-react/icons/IconBookmark";
import IconBookmarkFilled from "@tabler/icons-react/icons/IconBookmarkFilled";
import IconExternalLink from "@tabler/icons-react/icons/IconExternalLink";
import type { ComponentProps } from "react";
import { useLocale } from "@/lib/locale";
import { ActionLink } from "./common";
import { Button } from "./ui/button";

const actions = {
  register: { label: "detail.register", variant: "default", icon: IconExternalLink },
  follow: { label: "detail.follow", variant: "outline", icon: IconBookmark },
  unfollow: { label: "detail.unfollow", variant: "outline", icon: IconBookmarkFilled },
  edit: { label: "editor.edit", variant: "outline" },
  withdraw: { label: "detail.withdraw", variant: "destructive" },
  delete: { label: "detail.delete", variant: "destructive" },
  republish: { label: "detail.republish", variant: "outline" },
} as const;

export function DetailAction({
  kind,
  href,
  ...buttonProps
}: Omit<ComponentProps<typeof Button>, "children" | "variant"> & {
  kind: keyof typeof actions;
  href?: string;
}) {
  const { t } = useLocale();
  const action = actions[kind];
  const Icon = "icon" in action ? action.icon : undefined;
  const content = (
    <>
      {Icon && kind !== "register" && <Icon aria-hidden="true" />}
      {t(action.label)}
      {Icon && kind === "register" && <Icon aria-hidden="true" />}
    </>
  );
  return href ? (
    <ActionLink href={href} variant={action.variant}>
      {content}
    </ActionLink>
  ) : (
    <Button type="button" variant={action.variant} {...buttonProps}>
      {content}
    </Button>
  );
}
