import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import type { ReactNode } from "react";
import { loginHref, type Site } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { AppLink, Brand } from "./common";
import { PreferenceControls } from "./PreferencesControls";
import { buttonVariants } from "./ui/button";

const github = "https://github.com/match-with-us/website";

export function Header({
  destination,
  canSignIn,
  signedIn,
}: {
  destination: string;
  canSignIn: boolean;
  signedIn: boolean;
}) {
  const { t } = useLocale();
  const action = signedIn
    ? { href: "/dashboard", label: t("navigation.dashboard") }
    : canSignIn
      ? { href: loginHref(destination), label: t("account.signIn") }
      : { href: "/competition", label: t("navigation.browse") };
  return (
    <header className="sticky top-0 z-20 border-b bg-background">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-5 md:min-h-19 lg:px-10">
        <Brand />
        <nav
          className="hidden items-center gap-5 text-sm lg:flex xl:gap-10 [&_a]:py-3 [&_a:hover]:text-link"
          aria-label={t("navigation.homeSections")}
        >
          <AppLink href="/competition">{t("navigation.competitions")}</AppLink>
          <AppLink href="/#calendar">{t("calendar.title")}</AppLink>
          <AppLink href="/#faq">{t("navigation.faq")}</AppLink>
        </nav>
        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <PreferenceControls />
          </div>
          <AppLink
            href={action.href}
            className={buttonVariants({
              className:
                "gap-2 bg-foreground px-3 tracking-normal text-background normal-case hover:bg-foreground/85 sm:h-11 sm:px-5 sm:text-sm",
            })}
          >
            {action.label}
            <IconArrowRight className="hidden size-4 min-[360px]:block" aria-hidden="true" />
          </AppLink>
        </div>
      </div>
    </header>
  );
}

function FooterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="mb-3 font-sans text-sm font-semibold">{title}</h2>
      <div className="flex flex-col items-start gap-1 text-sm text-muted-foreground [&_a]:break-words [&_a]:py-1 [&_a:hover]:text-foreground [&_a:hover]:underline">
        {children}
      </div>
    </div>
  );
}

export function Footer({ socialLinks }: { socialLinks: Site["socialLinks"] }) {
  const { t } = useLocale();
  return (
    <footer className="border-t bg-muted/40">
      <div className="mx-auto max-w-7xl space-y-8 px-5 py-10 lg:px-10">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          <FooterGroup title={t("navigation.exploreLinks")}>
            <AppLink href="/competition">{t("navigation.competitions")}</AppLink>
            <AppLink href="/#calendar">{t("calendar.title")}</AppLink>
            <AppLink href="/#faq">{t("navigation.faq")}</AppLink>
          </FooterGroup>
          <FooterGroup title={t("navigation.projectLinks")}>
            <a href={github}>GitHub</a>
            <a href={`${github}/releases`}>{t("navigation.releases")}</a>
          </FooterGroup>
          <FooterGroup title={t("navigation.communityLinks")}>
            {socialLinks.map(({ url, label }) =>
              url ? (
                <a href={url} key={label}>
                  {label}
                </a>
              ) : (
                <span key={label} className="py-1">
                  {label} · {t("navigation.comingSoon")}
                </span>
              ),
            )}
          </FooterGroup>
          <FooterGroup title={t("navigation.legalLinks")}>
            <AppLink href="/privacy">{t("navigation.privacy")}</AppLink>
            <AppLink href="/terms">{t("navigation.terms")}</AppLink>
          </FooterGroup>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t pt-6">
          <Brand />
          <PreferenceControls />
        </div>
      </div>
    </footer>
  );
}
