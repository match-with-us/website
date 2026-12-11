import IconDeviceDesktop from "@tabler/icons-react/icons/IconDeviceDesktop";
import IconLanguage from "@tabler/icons-react/icons/IconLanguage";
import IconMoon from "@tabler/icons-react/icons/IconMoon";
import IconSun from "@tabler/icons-react/icons/IconSun";
import type { ReactNode } from "react";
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
  const label = `${t("navigation.theme")} · ${t(`navigation.${theme}`)}`;
  return (
    <PreferenceIsland name="theme">
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => setTheme(next)}
        aria-label={label}
        title={label}
      >
        <Icon aria-hidden="true" />
      </Button>
    </PreferenceIsland>
  );
}

export function LanguageSelector() {
  const { lang, setLang, t } = useLocale();
  const options = { en: t("navigation.english"), "zh-CN": t("navigation.chinese") };
  return (
    <PreferenceIsland name="language">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button type="button" variant="outline" />}
          aria-label={`${t("navigation.language")} · ${options[lang]}`}
        >
          <IconLanguage aria-hidden="true" data-icon="inline-start" />
          {options[lang]}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup value={lang} onValueChange={setLang}>
            {Object.entries(options).map(([value, label]) => (
              <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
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
