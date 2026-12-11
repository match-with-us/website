import IconDeviceDesktop from "@tabler/icons-react/icons/IconDeviceDesktop";
import IconLanguage from "@tabler/icons-react/icons/IconLanguage";
import IconMoon from "@tabler/icons-react/icons/IconMoon";
import IconSun from "@tabler/icons-react/icons/IconSun";
import type { ReactNode } from "react";
import { useLocale } from "@/lib/locale";
import { OptionsSelect } from "./OptionsSelect";
import { Button } from "./ui/button";

const modes = {
  system: { icon: IconDeviceDesktop, next: "light" },
  light: { icon: IconSun, next: "dark" },
  dark: { icon: IconMoon, next: "system" },
} as const;

function PreferenceIsland({ name, children }: { name: "theme" | "language"; children: ReactNode }) {
  return typeof window === "undefined" ? (
    <span data-island={name} className="inline-flex">
      {children}
    </span>
  ) : (
    children
  );
}

export function ThemeToggle() {
  const { theme, setTheme, t } = useLocale();
  const { icon: Icon, next } = modes[theme];
  return (
    <PreferenceIsland name="theme">
      <Button
        type="button"
        variant="outline"
        onClick={() => setTheme(next)}
        aria-label={`${t("navigation.theme")} · ${t(`navigation.${theme}`)}`}
      >
        <Icon aria-hidden="true" data-icon="inline-start" />
        {t(`navigation.${theme}`)}
      </Button>
    </PreferenceIsland>
  );
}

export function LanguageSelector() {
  const { lang, setLang, t } = useLocale();
  return (
    <PreferenceIsland name="language">
      <OptionsSelect
        fitOptions
        label={t("navigation.language")}
        icon={<IconLanguage aria-hidden="true" />}
        value={lang}
        onChange={setLang}
        options={[
          { value: "en", label: t("navigation.english") },
          { value: "zh-CN", label: t("navigation.chinese") },
        ]}
      />
    </PreferenceIsland>
  );
}

export function PreferenceControls() {
  return (
    <div className="flex items-center gap-3">
      <ThemeToggle />
      <LanguageSelector />
    </div>
  );
}
