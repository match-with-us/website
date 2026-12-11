import IconBrandGithub from "@tabler/icons-react/icons/IconBrandGithub";
import type { ReactNode } from "react";
import { loginHref } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { ActionLink, Brand } from "./common";
import { PreferenceControls } from "./PreferencesControls";
import { buttonVariants } from "./ui/button";

const github = "https://github.com/match-with-us/website";

function FooterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="mb-2 font-sans text-sm font-semibold">{title}</h2>
      <div className="flex flex-col items-start gap-1 text-sm text-muted-foreground [&_a]:break-words [&_a]:py-1 [&_a:hover]:text-foreground [&_a:hover]:underline">
        {children}
      </div>
    </div>
  );
}

export function Footer({ socialLinks }: { socialLinks?: ReactNode }) {
  const { t } = useLocale();
  return (
    <footer className="border-t bg-muted/30">
      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 lg:px-10">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          <FooterGroup title={t("navigation.exploreLinks")}>
            <a href="/competition">{t("navigation.competitions")}</a>
            <a href="/#faq">{t("navigation.faq")}</a>
          </FooterGroup>
          <FooterGroup title={t("navigation.projectLinks")}>
            <a href={github}>GitHub</a>
            <a href={`${github}/releases`}>{t("navigation.releases")}</a>
          </FooterGroup>
          <FooterGroup title={t("navigation.communityLinks")}>{socialLinks}</FooterGroup>
          <FooterGroup title={t("navigation.legalLinks")}>
            <a href="/privacy">{t("navigation.privacy")}</a>
            <a href="/terms">{t("navigation.terms")}</a>
          </FooterGroup>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t pt-5">
          <Brand />
          <PreferenceControls />
        </div>
      </div>
    </footer>
  );
}

export function Header({ destination }: { destination?: string }) {
  const { t } = useLocale();
  const here =
    destination ?? (typeof window === "undefined" ? "/" : location.pathname + location.search);
  return (
    <header className="sticky top-0 z-20 border-b bg-background">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 px-5 lg:px-10">
        <Brand />
        <nav
          className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex"
          aria-label={t("navigation.homeSections")}
        >
          <a href="/#problem">{t("navigation.problem")}</a>
          <a href="/#solution">{t("navigation.solution")}</a>
          <a href="/#faq">{t("navigation.faq")}</a>
        </nav>
        <div className="flex items-center gap-2 md:gap-3">
          <span className="hidden sm:inline-flex">
            <a
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
              href={github}
              aria-label="GitHub"
            >
              <IconBrandGithub />
            </a>
          </span>
          <span className="hidden sm:inline-flex">
            <ActionLink href="/competition">{t("navigation.browse")}</ActionLink>
          </span>
          <ActionLink href={loginHref(here)} primary>
            {t("navigation.signIn")}
          </ActionLink>
        </div>
      </div>
    </header>
  );
}
