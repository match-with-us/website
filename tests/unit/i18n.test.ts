import { expect, test } from "bun:test";
import { createTranslations, preferredLanguage, resources } from "../../web/src/lib/i18n";

function placeholders(text: string) {
  return [...text.matchAll(/{{\s*([\w]+)\s*}}/g)].map((match) => match[1]).sort();
}

test("resources cover the same interface and interpolation parameters in both languages", () => {
  const en = resources.en.translation;
  const zh = resources["zh-CN"].translation;
  expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
  for (const group of Object.keys(en) as (keyof typeof en)[]) {
    const english: Record<string, string> = en[group];
    const chinese: Record<string, string> = zh[group];
    expect(Object.keys(chinese).sort()).toEqual(Object.keys(english).filter(key => !key.endsWith("_one")).sort());
    for (const [key, value] of Object.entries(english)) {
      const translation = chinese[key.replace(/_one$/, "_other")];
      expect(translation.trim().length).toBeGreaterThan(0);
      expect(placeholders(translation)).toEqual(placeholders(value));
    }
  }
});

test("stored language takes precedence and directory counts follow locale plural rules", async () => {
  expect(preferredLanguage("en", ["zh-CN"])).toBe("en");
  expect(preferredLanguage(null, ["fr", "zh-Hans"])).toBe("zh-CN");
  expect(preferredLanguage(null, ["fr"])).toBe("en");
  const i18n = createTranslations("en");
  expect(i18n.t("directory.total", { count: 1 })).toBe("1 competition");
  expect(i18n.t("directory.total", { count: 2 })).toBe("2 competitions");
  await i18n.changeLanguage("zh-CN");
  expect(i18n.t("directory.total", { count: 1 })).toBe("共 1 场赛事");
});
