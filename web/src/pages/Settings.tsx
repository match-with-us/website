import { Connections } from "@/components/Connections";
import { AppLink, Page, PageTitle } from "@/components/common";
import { PreferenceControls } from "@/components/PreferencesControls";
import { buttonVariants } from "@/components/ui/button";
import { useLocale } from "@/lib/locale";
import { Profile, Security } from "./Account";

const sections = {
  profile: "navigation.profile",
  security: "navigation.security",
  preferences: "navigation.preferences",
} as const;
export type SettingsSection = keyof typeof sections;

export function SettingsNavigation({ section }: { section: SettingsSection }) {
  const { t } = useLocale();
  return (
    <nav className="flex flex-wrap gap-2" aria-label={t("navigation.settings")}>
      {Object.entries(sections).map(([key, label]) => (
        <AppLink
          key={key}
          href={`/settings/${key}`}
          aria-current={key === section ? "page" : undefined}
          className={buttonVariants({ variant: key === section ? "secondary" : "ghost" })}
        >
          {t(label)}
        </AppLink>
      ))}
    </nav>
  );
}

export function Settings({ section }: { section: SettingsSection }) {
  const { t } = useLocale();
  return (
    <Page>
      <PageTitle title={t("navigation.settings")} />
      <SettingsNavigation section={section} />
      {section === "profile" ? (
        <Profile />
      ) : section === "security" ? (
        <>
          <Security />
          <Connections />
        </>
      ) : (
        <section className="space-y-4">
          <h2>{t("navigation.preferences")}</h2>
          <PreferenceControls />
        </section>
      )}
    </Page>
  );
}
