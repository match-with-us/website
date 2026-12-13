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

test("stored language takes precedence over browser preferences", () => {
	expect(preferredLanguage("en", ["zh-CN"])).toBe("en");
	expect(preferredLanguage(null, ["fr", "zh-Hans"])).toBe("zh-CN");
	expect(preferredLanguage(null, ["fr"])).toBe("en");
});

test("calendar and directory counts use the requested locale without falling back", () => {
	const i18n = createTranslations("en");
	for (const lng of ["en", "zh-CN"] as const) {
		const plurals = new Intl.PluralRules(lng);
		for (const key of ["calendar.count", "directory.total"] as const) {
			for (const count of [1, 2]) {
				const result = i18n.t(key, { lng, count, returnDetails: true });
				expect(result.usedLng).toBe(lng);
				expect(result.exactUsedKey).toBe(`${key}_${plurals.select(count)}`);
				expect(result.res).toContain(String(count));
			}
		}
	}
});
