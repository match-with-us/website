import IconDeviceDesktop from "@tabler/icons-react/icons/IconDeviceDesktop";
import IconLanguage from "@tabler/icons-react/icons/IconLanguage";
import IconMoon from "@tabler/icons-react/icons/IconMoon";
import IconSun from "@tabler/icons-react/icons/IconSun";
import { useLocale } from "@/lib/locale";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const modes = {
  system: { icon: IconDeviceDesktop, next: "light" },
  light: { icon: IconSun, next: "dark" },
  dark: { icon: IconMoon, next: "system" },
} as const;

export function PreferenceControls() {
  const { theme, setTheme, lang, setLang, t } = useLocale();
  const { icon: Icon, next } = modes[theme];
  const label = `${t("navigation.theme")} · ${t(`navigation.${theme}`)}`;
  const languages = { en: t("navigation.english"), "zh-CN": t("navigation.chinese") };
  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => setTheme(next)}
        aria-label={label}
        title={label}
      >
        <Icon aria-hidden="true" className="size-4.5" stroke={1.6} />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="outline"
              className="px-3 text-sm tracking-normal normal-case"
            />
          }
          aria-label={`${t("navigation.language")} · ${languages[lang]}`}
        >
          <IconLanguage aria-hidden="true" className="size-4.5" stroke={1.6} />
          {languages[lang]}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup value={lang} onValueChange={setLang}>
            {Object.entries(languages).map(([value, name]) => (
              <DropdownMenuRadioItem key={value} value={value} lang={value} closeOnClick>
                {name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
