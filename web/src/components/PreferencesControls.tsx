import IconDeviceDesktop from "@tabler/icons-react/icons/IconDeviceDesktop";
import IconMoon from "@tabler/icons-react/icons/IconMoon";
import IconSun from "@tabler/icons-react/icons/IconSun";
import IconWorld from "@tabler/icons-react/icons/IconWorld";
import { useLocale } from "@/lib/locale";
import { Button } from "./ui/button";

const modes = {
  system: { icon: IconDeviceDesktop, next: "light" },
  light: { icon: IconSun, next: "dark" },
  dark: { icon: IconMoon, next: "system" },
} as const;

export function PreferenceControls({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme, lang, setLang, t } = useLocale();
  const { icon: Icon, next } = modes[theme];
  const label = `${t("navigation.theme")} · ${t(`navigation.${theme}`)}`;
  return (
    <div className="flex items-center gap-1">
      <label className="relative flex h-10 min-w-10 cursor-pointer items-center justify-center gap-2 px-2 text-sm hover:bg-muted focus-within:outline-2 focus-within:outline-ring">
        <IconWorld aria-hidden="true" size={18} stroke={1.6} />
        {!compact && t(lang === "en" ? "navigation.english" : "navigation.chinese")}
        <select
          aria-label={t("navigation.language")}
          title={t("navigation.language")}
          value={lang}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          onChange={(event) => setLang(event.target.value === "en" ? "en" : "zh-CN")}
        >
          <option value="en" lang="en">
            {t("navigation.english")}
          </option>
          <option value="zh-CN" lang="zh-CN">
            {t("navigation.chinese")}
          </option>
        </select>
      </label>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setTheme(next)}
        aria-label={label}
        title={label}
      >
        <Icon aria-hidden="true" className="size-4.5" stroke={1.6} />
      </Button>
    </div>
  );
}
