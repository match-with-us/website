import { expect, test } from "@playwright/test";

test("visitor can use the calendar, language and theme, then search the directory", async ({
	page,
}, info) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"Find your next",
	);
	const calendar = page.getByRole("region", { name: "Competition calendar" });
	const grid = calendar.getByRole("grid");
	await expect(grid).toHaveAttribute("aria-label", /.+/);
	const initialMonth = (await grid.getAttribute("aria-label"))!;
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({
		path: `/artifacts/landing-${info.project.name}-light.png`,
		fullPage: true,
	});
	await calendar.getByRole("button", { name: "Next month" }).click();
	await expect(grid).not.toHaveAttribute("aria-label", initialMonth);
	await calendar.getByRole("button", { name: "Today", exact: true }).click();
	await expect(grid).toHaveAttribute("aria-label", initialMonth);

	await page.getByRole("combobox", { name: "Theme" }).selectOption("dark");
	await expect(page.locator("html")).toHaveClass(/dark/);
	await page.getByRole("combobox", { name: "Language" }).selectOption("zh-CN");
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"发现你的",
	);
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({
		path: `/artifacts/landing-${info.project.name}-dark-zh.png`,
		fullPage: true,
	});
	await page.getByRole("combobox", { name: "语言" }).selectOption("en");
	await page
		.getByRole("link", { name: "Browse competitions", exact: true })
		.click();
	await expect(page).toHaveURL(/\/competition\/?$/);
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	await expect(page.getByLabel("Ended", { exact: true })).not.toBeChecked();
	await page
		.getByLabel("Search competitions")
		.fill("Nonexistent fixture competition");
	await page.getByLabel("Search competitions").press("Enter");
	await expect(page).toHaveURL(/q=Nonexistent/);
	await expect(page.getByText("No matching competitions.")).toBeVisible();
});
