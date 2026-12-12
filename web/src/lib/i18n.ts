import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./messages/en";
import zhCN from "./messages/zh-CN";

export type Language = "en" | "zh-CN";
export const resources = { en: { translation: en }, "zh-CN": { translation: zhCN } };

export function directoryHeading(language: Language, scope: string | null) {
  const t = resources[language].translation;
  if (scope === "personal")
    return { title: t.home.following, description: t.directory.followingDescription };
  if (scope === "authored")
    return { title: t.account.publications, description: t.directory.publicationsDescription };
  return { title: t.detail.directory, description: t.directory.description };
}

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: (typeof resources)["en"];
    strictKeyChecks: true;
  }
}

export function preferredLanguage(
  saved: string | null,
  browserLanguages: readonly string[],
): Language {
  if (saved === "en" || saved === "zh-CN") return saved;
  for (const tag of browserLanguages) {
    const language = tag.split("-")[0].toLowerCase();
    if (language === "zh") return "zh-CN";
    if (language === "en") return "en";
  }
  return "en";
}

export function createTranslations(language: Language) {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    lng: language,
    supportedLngs: ["en", "zh-CN"],
    load: "currentOnly",
    resources,
    fallbackLng: "en",
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}
