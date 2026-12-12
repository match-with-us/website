import { expect, type Locator, test } from "@playwright/test";

async function box(locator: Locator) {
	const bounds = await locator.boundingBox();
	if (!bounds) throw new Error(`Missing bounds for ${locator}`);
	return bounds;
}

test("visitor can use the calendar, language and theme, then search the directory", async ({
	page,
}, info) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toContainText(
		"Find your next",
	);
	const calendar = page.getByRole("region", { name: "Competition calendar" });
	const grid = calendar.getByRole("grid");
	const initialMonth = await grid.getAttribute("aria-label");
	if (!initialMonth) throw new Error("Missing calendar month");
	expect((await box(grid)).width).toBeGreaterThan(
		(await box(calendar)).width * 0.75,
	);
	await expect(
		page.getByRole("searchbox", { name: "Search competitions" }),
	).toBeVisible();
	await expect(
		page.getByRole("link", { name: "University sign-in" }),
	).toHaveAttribute("href", "/login?returnTo=%2F");
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({
		path: `/artifacts/landing-${info.project.name}-light.png`,
		fullPage: true,
	});
	await calendar
		.getByRole("button", { name: "Next month", exact: true })
		.click();
	await expect(grid).not.toHaveAttribute("aria-label", initialMonth);
	const day = grid.locator("button[data-day][tabindex='0']");
	await day.press("ArrowLeft");
	await expect(grid).toHaveAttribute("aria-label", initialMonth);
	await expect(day).toBeFocused();
	await calendar.getByRole("button", { name: "Today", exact: true }).click();
	await expect(day).toHaveAttribute("aria-current", "date");

	const footer = page.getByRole("contentinfo");
	await expect(footer.getByRole("heading")).toHaveText([
		"Explore",
		"Project",
		"Legal",
	]);
	await expect(footer.getByRole("link", { name: "Releases" })).toHaveAttribute(
		"href",
		"https://github.com/match-with-us/website/releases",
	);
	const theme = footer.getByRole("button", { name: /^Theme/ });
	await expect(theme).toHaveAccessibleName(/System/);
	await expect(theme).toHaveText("");
	await theme.click();
	await expect(theme).toHaveAccessibleName(/Light/);
	await theme.press("Enter");
	await expect(theme).toHaveAccessibleName(/Dark/);
	await expect(page.locator("html")).toHaveClass(/dark/);
	await footer
		.getByRole("combobox", { name: "Language" })
		.selectOption("zh-CN");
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
	await footer.getByRole("combobox", { name: "语言" }).selectOption("en");
	await page
		.getByRole("link", { name: "All competitions", exact: true })
		.click();
	await expect(page).toHaveURL(/\/competition\/?$/);
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	if (info.project.name === "mobile") {
		await page.getByRole("button", { name: "Filters" }).click();
	}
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
	const primary = page.getByRole("button", {
		name: "Continue with university",
	});
	const secondary = page.getByRole("link", { name: "Continue browsing" });
	const primaryBox = await box(primary);
	const secondaryBox = await box(secondary);
	expect(secondaryBox.x).toBeCloseTo(primaryBox.x, 0);
	expect(secondaryBox.width).toBeCloseTo(primaryBox.width, 0);
	await school.click();
	await expect(
		page.getByRole("option", { name: "Example University" }),
	).toBeVisible();
	const panel = page.locator('[data-slot="select-content"]');
	await expect(panel).toHaveAttribute("data-side", "bottom");
	const field = await box(school);
	await expect
		.poll(async () => {
			const popup = await box(panel);
			return Math.max(
				Math.abs(popup.x - field.x),
				Math.abs(popup.width - field.width),
			);
		})
		.toBeLessThan(1);
	expect((await box(panel)).y).toBeGreaterThanOrEqual(field.y + field.height);
	await page.keyboard.press("Escape");
	await expect(school).toBeFocused();
	await page.setViewportSize({
		width: await page.evaluate(() => window.innerWidth),
		height: 280,
	});
	await school.evaluate((field) =>
		field.scrollIntoView({ block: "end", behavior: "instant" }),
	);
	await school.click();
	await expect(panel).toHaveAttribute("data-side", "top");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("contentinfo")).toHaveCount(0);
	await expect(page.locator("main form select:visible")).toHaveCount(0);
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
			if (path === "/") {
				const grid = await box(page.getByRole("grid"));
				expect(grid.x + grid.width).toBeLessThanOrEqual(width);
			}
		}
	}
});

test("typing and FAQ expansion survive delayed hydration", async ({ page }) => {
	let release!: () => void;
	const ready = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route("**/*", async (route) => {
		if (route.request().resourceType() === "script") await ready;
		await route.continue();
	});
	const openAnswers = page.locator("#faq details[open]");
	const search = page.getByRole("searchbox", { name: "Search competitions" });
	const query = "engineering & design";
	try {
		await page.goto("/", { waitUntil: "commit" });
		const questions = page.locator("#faq summary");
		await questions.nth(0).click();
		await questions.nth(1).click();
		await expect(openAnswers).toHaveCount(2);
		await search.fill(query);
	} finally {
		release();
	}
	await expect(
		page.locator('[data-calendar-interactive="true"]'),
	).toBeVisible();
	await expect(openAnswers).toHaveCount(2);
	await expect(search).toBeFocused();
	await expect(search).toHaveValue(query);
	await search.press("Enter");
	await expect(page).toHaveURL(/\/competition\?/);
	expect(new URL(page.url()).searchParams.get("q")).toBe(query);
	await expect(page.getByRole("searchbox")).toHaveValue(query);
});

test("a short public page fills a tall viewport", async ({ page }, info) => {
	test.skip(info.project.name !== "desktop", "Desktop layout");
	await page.setViewportSize({ width: 1200, height: 1500 });
	await page.goto("/privacy");
	const bottom = await page
		.getByRole("contentinfo")
		.evaluate((footer) => footer.getBoundingClientRect().bottom);
	expect(Math.abs(bottom - 1500)).toBeLessThan(2);
});
