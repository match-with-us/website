import { expect, test } from "@playwright/test";
import { campusLogin } from "./campus";

test("editing preserves untouched Markdown, editable source blocks and drafts across layouts", async ({
	page,
}) => {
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
			start: { date: "2030-01-01" },
			end: { date: "2030-01-02" },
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
	await page.goto(path + "/edit");
	await expect(notes).toHaveAttribute("contenteditable", "true");
	await expect(blocks.first()).toBeVisible();
	await page
		.getByLabel("Title", { exact: true })
		.fill("Retitled without changing notes");
	await save.click();
	await expect(page).toHaveURL(new RegExp(path + "$"));
	expect(
		(await (await page.request.get("/api/v1/competitions/" + id)).json()).notes,
	).toBe(original);

	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(path + "/edit");
	const draft =
		original.replaceAll("\r\n", "\n") + "\nDraft from the wide editor.";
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
	await expect(page).toHaveURL(new RegExp(path + "$"));
	const stored = (
		await (await page.request.get("/api/v1/competitions/" + id)).json()
	).notes;
	expect(stored).toContain("A <kbd>Enter</kbd> shortcut.");
	expect(stored).toContain("[organizer]: https://example.org/rules");
	await expect(
		page.getByRole("link", { name: "rules", exact: true }),
	).toHaveAttribute("href", "https://example.org/rules");
	await expect(page.locator("article kbd")).toHaveCount(0);
});
