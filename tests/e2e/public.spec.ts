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

	const theme = page.getByRole("combobox", { name: "Theme" });
	await theme.focus();
	await theme.press("Enter");
	await page.getByRole("option", { name: "Dark", exact: true }).click();
	await expect(page.locator("html")).toHaveClass(/dark/);
	await page.getByRole("combobox", { name: "Language" }).click();
	await page.getByRole("option", { name: "简体中文" }).click();
	await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"发现你的",
	);
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({
		path: `/artifacts/landing-${info.project.name}-dark-zh.png`,
		fullPage: true,
	});
	await page.reload();
	await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
	await expect(page.locator("html")).toHaveClass(/dark/);
	await page.getByRole("combobox", { name: "语言" }).click();
	await page.getByRole("option", { name: "English" }).click();
	await page
		.getByRole("link", { name: "Browse competitions", exact: true })
		.click();
	await expect(page).toHaveURL(/\/competition\/?$/);
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	await expect(
		page.getByRole("checkbox", { name: "Ended", exact: true }),
	).not.toBeChecked();
	await page
		.getByLabel("Search competitions")
		.fill("Nonexistent fixture competition");
	await page.getByLabel("Search competitions").press("Enter");
	await expect(page).toHaveURL(/q=Nonexistent/);
	await expect(page.getByText("No matching competitions.")).toBeVisible();
});

test("sign-in has its own layout and keyboard-accessible university chooser", async ({
	page,
}) => {
	const siteRequests: string[] = [];
	page.on("request", (request) => {
		if (new URL(request.url()).pathname === "/api/v1/site")
			siteRequests.push(request.url());
	});
	await page.goto("/login");
	const school = page.getByRole("combobox", {
		name: "University",
		exact: true,
	});
	await school.focus();
	await school.press("Enter");
	await expect(
		page.getByRole("option", { name: "Example University" }),
	).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(school).toBeFocused();
	await expect(page.getByRole("contentinfo")).toHaveCount(0);
	await expect(page.locator("select:visible")).toHaveCount(0);
	expect(siteRequests).toHaveLength(0);
});

test("the guest header and login fit narrow mobile viewports", async ({
	page,
}, info) => {
	test.skip(info.project.name !== "mobile", "Mobile layout regression");
	for (const width of [320, 390]) {
		await page.setViewportSize({ width, height: 844 });
		for (const path of ["/", "/login"]) {
			await page.goto(path);
			await expect(page.locator("main h1")).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth),
			).toBeLessThanOrEqual(width);
		}
	}
});
