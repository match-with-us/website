import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { createTranslations, type Language } from "./i18n";

export type Theme = "system" | "light" | "dark";

// A fixed translator never changes another concurrent SSR request's language.
const translations = createTranslations("en");
const LocaleContext = createContext<ReturnType<typeof usePreferences> | null>(null);

function persist(key: string, value: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: The next server-rendered navigation needs the preference.
  document.cookie = `mwu_${key}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Cookies remain available in restricted storage contexts. */
  }
}

function usePreferences(initialLanguage: Language, initialTheme: Theme) {
  const [lang, updateLanguage] = useState(initialLanguage);
  const [theme, updateTheme] = useState(initialTheme);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    function sync(event: StorageEvent) {
      const value = event.newValue;
      if (event.key === "theme" && (value === "dark" || value === "light" || value === "system"))
        updateTheme(value);
      if (event.key === "lang" && (value === "en" || value === "zh-CN")) updateLanguage(value);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () =>
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);
  return useMemo(
    () => ({
      lang,
      theme,
      t: translations.getFixedT(lang),
      setLang(next: Language) {
        persist("lang", next);
        updateLanguage(next);
      },
      setTheme(next: Theme) {
        persist("theme", next);
        updateTheme(next);
      },
      localized(zh: string, en: string) {
        return lang === "zh-CN" ? zh || en : en || zh;
      },
    }),
    [lang, theme],
  );
}

export function useLocale() {
  const locale = useContext(LocaleContext);
  if (!locale) throw new Error("Missing Preferences provider");
  return locale;
}

export function Preferences({
  children,
  initialLanguage = "en",
  initialTheme = "system",
}: {
  children: ReactNode;
  initialLanguage?: Language;
  initialTheme?: Theme;
}) {
  const value = usePreferences(initialLanguage, initialTheme);
  return <LocaleContext value={value}>{children}</LocaleContext>;
}
