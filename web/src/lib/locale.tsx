import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { createTranslations, type Language, preferredLanguage } from "./i18n";

type Theme = "system" | "light" | "dark";
const ThemeContext = createContext<{ theme: Theme; setTheme: (value: Theme) => void } | null>(null);

export function useLocale() {
  const theme = useContext(ThemeContext);
  const { i18n, t } = useTranslation();
  if (!theme) throw new Error("Missing Preferences provider");
  const lang: Language = i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";
  function setLang(next: Language) {
    void i18n.changeLanguage(next);
  }
  function localized(zh: string, en: string) {
    return lang === "zh-CN" ? zh || en : en || zh;
  }
  return { ...theme, lang, t, setLang, localized };
}

export function Preferences({ children }: { children: ReactNode }) {
  const [i18n] = useState(() =>
    createTranslations(
      typeof window === "undefined"
        ? "zh-CN"
        : preferredLanguage(localStorage.getItem("lang"), navigator.languages),
    ),
  );
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "system";
    const saved = localStorage.getItem("theme");
    return saved === "dark" || saved === "light" ? saved : "system";
  });
  useEffect(() => {
    const update = (lang: string) => {
      document.documentElement.lang = lang;
      localStorage.setItem("lang", lang);
    };
    update(i18n.language);
    i18n.on("languageChanged", update);
    return () => {
      i18n.off("languageChanged", update);
    };
  }, [i18n]);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () =>
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    update();
    media.addEventListener("change", update);
    localStorage.setItem("theme", theme);
    return () => media.removeEventListener("change", update);
  }, [theme]);
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>
    </I18nextProvider>
  );
}
