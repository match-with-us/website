import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { createTranslations, type Language, preferredLanguage } from "./i18n";

export type Theme = "system" | "light" | "dark";
const ThemeContext = createContext<{ theme: Theme; setTheme: (value: Theme) => void } | null>(null);

function saved(key: string) {
  const cookie = document.cookie
    .split("; ")
    .find((pair) => pair.startsWith(`mwu_${key}=`))
    ?.split("=")[1];
  if (cookie) return cookie;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function persist(key: string, value: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: The document navigation must see this non-sensitive preference synchronously.
  document.cookie = `mwu_${key}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Cookies remain available in restricted storage contexts. */
  }
}

function currentTheme(): Theme {
  const value = saved("theme");
  return value === "dark" || value === "light" ? value : "system";
}
function changeTheme(value: Theme) {
  persist("theme", value);
  window.dispatchEvent(new Event("mwu-theme"));
}
function subscribeTheme(update: () => void) {
  window.addEventListener("mwu-theme", update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener("mwu-theme", update);
    window.removeEventListener("storage", update);
  };
}

export function useLocale() {
  const theme = useContext(ThemeContext);
  const { i18n, t } = useTranslation();
  if (!theme) throw new Error("Missing Preferences provider");
  const lang: Language = i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";
  function setLang(next: Language) {
    persist("lang", next);
    void i18n.changeLanguage(next);
    // A document can contain several separately mounted controls and server-rendered copy.
    if (document.querySelector("[data-island]")) location.reload();
  }
  function localized(zh: string, en: string) {
    return lang === "zh-CN" ? zh || en : en || zh;
  }
  return { ...theme, lang, t, setLang, localized };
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
  const [i18n] = useState(() =>
    createTranslations(
      typeof window === "undefined"
        ? initialLanguage
        : preferredLanguage(
            saved("lang"),
            document.documentElement.hasAttribute("data-document")
              ? [document.documentElement.lang]
              : navigator.languages,
          ),
    ),
  );
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => initialTheme);
  useEffect(() => {
    document.documentElement.lang = i18n.language;
    const update = (lang: string) => {
      document.documentElement.lang = lang;
    };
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
    return () => media.removeEventListener("change", update);
  }, [theme]);
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeContext.Provider value={{ theme, setTheme: changeTheme }}>
        {children}
      </ThemeContext.Provider>
    </I18nextProvider>
  );
}
