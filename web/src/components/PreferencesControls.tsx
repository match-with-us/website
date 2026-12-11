import IconDeviceDesktop from "@tabler/icons-react/icons/IconDeviceDesktop";
import IconLanguage from "@tabler/icons-react/icons/IconLanguage";
import IconMoon from "@tabler/icons-react/icons/IconMoon";
import IconSun from "@tabler/icons-react/icons/IconSun";
import { useLocale } from "@/lib/locale";
import { OptionsSelect } from "./OptionsSelect";

export function PreferencesControls({ language = false }: { language?: boolean }) {
  const { theme, setTheme, lang, setLang, t } = useLocale();
  if (language)
    return (
      <OptionsSelect
        label={t("navigation.language")}
        icon={<IconLanguage />}
        value={lang}
        onChange={setLang}
        options={[
          { value: "en", label: t("navigation.english") },
          { value: "zh-CN", label: t("navigation.chinese") },
        ]}
      />
    );
  const Icon = theme === "system" ? IconDeviceDesktop : theme === "dark" ? IconMoon : IconSun;
  return (
    <OptionsSelect
      compact
      label={t("navigation.theme")}
      icon={<Icon />}
      value={theme}
      onChange={setTheme}
      options={[
        { value: "system", label: t("navigation.system") },
        { value: "light", label: t("navigation.light") },
        { value: "dark", label: t("navigation.dark") },
      ]}
    />
  );
}
