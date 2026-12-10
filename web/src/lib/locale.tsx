import { createContext, type ReactNode, useContext, useEffect, useState } from "react";

type Lang = "en" | "zh-CN";
type Theme = "system" | "light" | "dark";
type Locale = {
  lang: Lang;
  t: (zh: string, en: string) => string;
  setLang: (l: Lang) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
};
const Ctx = createContext<Locale | null>(null);
export function useLocale() {
  const locale = useContext(Ctx);
  if (!locale) throw new Error("Missing Preferences provider");
  return locale;
}
export function Preferences({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    if (typeof window === "undefined") return "zh-CN";
    const saved = localStorage.getItem("lang");
    return saved === "en" || saved === "zh-CN"
      ? saved
      : navigator.language.startsWith("zh")
        ? "zh-CN"
        : "en";
  });
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "system";
    const value = localStorage.getItem("theme");
    return value === "dark" || value === "light" ? value : "system";
  });
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("lang", lang);
  }, [lang]);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    };
    update();
    media.addEventListener("change", update);
    localStorage.setItem("theme", theme);
    return () => media.removeEventListener("change", update);
  }, [theme]);
  return (
    <Ctx.Provider
      value={{ lang, setLang, theme, setTheme, t: (zh, en) => (lang === "en" ? en : zh) }}
    >
      {children}
    </Ctx.Provider>
  );
}
