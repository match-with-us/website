import { expect, test } from "@playwright/test";
import { campusLogin } from "./campus";

test("editing preserves untouched Markdown, editable source blocks and drafts across layouts", async ({
	page,
}, info) => {
	test.skip(
		info.project.name !== "desktop",
		"This case resizes through both editor layouts.",
	);
	const externalRequests: string[] = [];
	await page.route("https://images.example.org/**", (route) => {
		externalRequests.push(route.request().url());
		return route.abort();
	});
	const original = [
		"# 原始 🚀",
		"",
		"A <kbd>⌘</kbd> shortcut.",
		"",
		"Read the [rules][organizer].",
		"",
		"[organizer]: https://example.org/rules",
		"",
		"- [x] 已完成",
		"",
		"![Rules](https://images.example.org/rules.png)",
		"",
		"|Name|Value|",
		"|---|---|",
		`|Title|${"long-word".repeat(32)}|`,
		"",
	].join("\r\n");
	await page.goto("/competition/new");
	await campusLogin(page, "editor");
	await expect(page).toHaveURL(/\/competition\/new$/);
	const created = await page.request.post("/api/v1/competitions", {
		data: {
			title: "Source preservation",
			summary: "A Markdown round trip",
			organizer: "Campus club",
			timezone: "Asia/Shanghai",
			start: { at: "2030-01-01T00:00:00Z" },
			end: { at: "2030-01-02T00:00:00Z" },
			sources: [{ url: "https://example.org" }],
			tags: { discipline: ["physics"], type: ["academic"] },
			notes: original,
		},
	});
	expect(created.ok()).toBeTruthy();
	const { id } = await created.json();
	const path = `/competition/${id}`;
	const notes = page.getByRole("textbox", {
		name: "Markdown notes",
		exact: true,
	});
	const source = page.locator("textarea").and(notes);
	const blocks = page.getByRole("textbox", {
		name: "Original Markdown block",
		exact: true,
	});
	const save = page.getByRole("button", { name: "Save changes" });

	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(`${path}/edit`);
	await expect(notes).toHaveAttribute("contenteditable", "true");
	await expect(blocks.first()).toBeVisible();
	await page
		.getByLabel("Title", { exact: true })
		.fill("Retitled without changing notes");
	await save.click();
	await expect(page).toHaveURL(new RegExp(`${path}$`));
	expect(
		(await (await page.request.get(`/api/v1/competitions/${id}`)).json()).notes,
	).toBe(original);

	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(`${path}/edit`);
	const draft = `${original.replaceAll("\r\n", "\n")}\nDraft from the wide editor.`;
	await source.fill(draft);
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(notes).toHaveAttribute("contenteditable", "true");
	await expect(notes).toContainText("Draft from the wide editor.");
	const raw = blocks.first();
	await expect(raw).toHaveValue("A <kbd>⌘</kbd> shortcut.");
	await raw.click();
	await page.keyboard.press("Home");
	await page.keyboard.press("Shift+End");
	await page.keyboard.insertText("A <kbd>Enter</kbd> shortcut.");
	await expect(raw).toHaveValue("A <kbd>Enter</kbd> shortcut.");
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(source).toHaveValue(/A <kbd>Enter<\/kbd> shortcut\./);
	await save.click();
	await expect(page).toHaveURL(new RegExp(`${path}$`));
	const stored = (
		await (await page.request.get(`/api/v1/competitions/${id}`)).json()
	).notes;
	expect(stored).toContain("A <kbd>Enter</kbd> shortcut.");
	expect(stored).toContain("[organizer]: https://example.org/rules");
	await expect(
		page.getByRole("link", { name: "rules", exact: true }),
	).toHaveAttribute("href", "https://example.org/rules");
	await expect(page.locator("article kbd")).toHaveCount(0);
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(page.locator("article .typeset-scroll table")).toBeVisible();
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(390);
	expect(externalRequests).toEqual([]);
});

test("a failed phone editor chunk leaves a usable source field and intact draft", async ({
	page,
}, info) => {
	test.skip(
		info.project.name !== "mobile",
		"Only narrow layouts import the rich editor.",
	);
	await page.route("**/assets/RichEditor-*.js", (route) => route.abort());
	await page.goto("/competition/new");
	await campusLogin(page, "editor");
	const title = page.getByLabel("Title", { exact: true });
	await title.fill("Unsaved");
	const raw = page.locator("textarea#competition-notes");
	await raw.fill("Original **draft**");
	await expect(title).toHaveValue("Unsaved");
	await page.setViewportSize({ width: 1400, height: 900 });
	await expect(raw).toHaveValue("Original **draft**");
});
