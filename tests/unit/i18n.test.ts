import { expect, test } from "bun:test";
import {
	createTranslations,
	preferredLanguage,
	resources,
} from "../../web/src/lib/i18n";

function signature(catalog: Record<string, Record<string, string>>) {
	return Object.fromEntries(
		Object.entries(catalog).flatMap(([group, messages]) =>
			Object.entries(messages)
				.filter(([key]) => !key.endsWith("_one"))
				.map(([key, text]) => [
					`${group}.${key}`,
					text.trim()
						? Array.from(text.matchAll(/{{\s*(\w+)\s*}}/g), (m) => m[1]).sort()
						: null,
				]),
		),
	);
}
test("catalogs have matching keys and interpolation parameters", () => {
	const english = signature(resources.en.translation);
	expect(Object.values(english)).not.toContain(null);
	expect(signature(resources["zh-CN"].translation)).toEqual(english);
});

test("stored language takes precedence and directory counts follow locale plural rules", () => {
	expect(preferredLanguage("en", ["zh-CN"])).toBe("en");
	expect(preferredLanguage(null, ["fr", "zh-Hans"])).toBe("zh-CN");
	expect(preferredLanguage(null, ["fr"])).toBe("en");
	const i18n = createTranslations("en");
	const english = i18n.getFixedT("en");
	const chinese = i18n.getFixedT("zh-CN");
	expect<string>(english("directory.total", { count: 1 })).toBe(
		"1 competition",
	);
	expect<string>(chinese("directory.total", { count: 1 })).toBe("共 1 场赛事");
	expect<string>(english("directory.total", { count: 2 })).toBe(
		"2 competitions",
	);
});
