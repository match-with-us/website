import { expect, type Locator, test } from "@playwright/test";
import en from "../../web/src/lib/messages/en";
import zh from "../../web/src/lib/messages/zh-CN";

// The landing page defers offscreen sections. Paint them for full-page reports.
const landingScreenshot = {
	fullPage: true,
	style: "main section { content-visibility: visible !important; }",
};

async function box(locator: Locator) {
	const bounds = await locator.boundingBox();
	if (!bounds) throw new Error(`Missing bounds for ${locator}`);
	return bounds;
}

test("visitors can change the calendar month and search the directory", async ({
	page,
}, info) => {
	await page.goto("/");
	const calendar = page.getByRole("region", { name: en.calendar.title });
	const grid = calendar.getByRole("grid");
	const initialMonth = await grid.getAttribute("aria-label");
	if (!initialMonth) throw new Error("Missing calendar month");
	expect((await box(grid)).width).toBeGreaterThan(
		(await box(calendar)).width * 0.75,
	);
	await expect(
		page.getByRole("searchbox", { name: en.directory.searchLabel }),
	).toBeVisible();
	await expect(
		page.getByRole("link", { name: en.account.signIn }),
	).toHaveAttribute("href", "/login?returnTo=%2Fdashboard");
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({
		...landingScreenshot,
		path: `/artifacts/landing-${info.project.name}-light.png`,
	});
	await calendar
		.getByRole("button", { name: en.calendar.nextMonth, exact: true })
		.click();
	await expect(grid).not.toHaveAttribute("aria-label", initialMonth);
	const day = grid.locator("button[data-day][tabindex='0']");
	await day.press("ArrowLeft");
	await expect(grid).toHaveAttribute("aria-label", initialMonth);
	await expect(day).toBeFocused();
	await calendar
		.getByRole("button", { name: en.calendar.today, exact: true })
		.click();
	await expect(day).toHaveAttribute("aria-current", "date");

	await page.getByRole("link", { name: en.home.all, exact: true }).click();
	await expect(page).toHaveURL(/\/competition\/?$/);
	await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	if (info.project.name === "mobile") {
		await page.getByRole("button", { name: en.directory.filters }).click();
	}
	await expect(
		page.getByRole("checkbox", { name: en.directory.ended, exact: true }),
	).not.toBeChecked();
	const search = page.getByRole("searchbox");
	await search.fill("Nonexistent fixture competition");
	await search.press("Enter");
	await expect(page).toHaveURL(/q=Nonexistent/);
	await expect(page.getByText(en.directory.empty)).toBeVisible();
});

test("community links and shared preference menus persist across page loads", async ({
	page,
}, info) => {
	await page.goto("/");
	const footer = page.getByRole("contentinfo");
	const nav = en.navigation;
	await expect(footer.getByRole("heading")).toHaveText([
		nav.exploreLinks,
		nav.projectLinks,
		nav.communityLinks,
		nav.legalLinks,
	]);
	for (const label of ["X", "Discord"]) {
		await expect(
			footer.getByText(`${label} · ${nav.comingSoon}`),
		).toBeVisible();
		await expect(
			footer.getByRole("link", { name: label, exact: true }),
		).toHaveCount(0);
	}
	await expect(
		footer.getByRole("link", { name: nav.releases }),
	).toHaveAttribute(
		"href",
		"https://github.com/match-with-us/website/releases",
	);
	const theme = footer.getByRole("button", { name: nav.theme });
	await expect(theme).toHaveAccessibleName(`${nav.theme} · ${nav.system}`);
	await expect(theme).toHaveText("");
	await theme.click();
	await expect(theme).toHaveAccessibleName(`${nav.theme} · ${nav.light}`);
	await theme.press("Enter");
	await expect(theme).toHaveAccessibleName(`${nav.theme} · ${nav.dark}`);
	await expect(page.locator("html")).toHaveClass(/dark/);
	const heading = page.getByRole("heading", { level: 1 });
	await expect(heading).toHaveText(/\S/);
	const [initialHeading] = await heading.allTextContents();
	const language = footer.getByRole("button", { name: nav.language });
	await language.press("Enter");
	await expect(
		page.getByRole("menuitemradio", { name: nav.english }),
	).toBeChecked();
	await page.getByRole("menuitemradio", { name: nav.chinese }).click();
	await expect(page.getByRole("menu")).toBeHidden();
	await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
	await expect(heading).not.toHaveText(initialHeading);
	await expect(heading).toHaveText(/\S/);
	const [translatedHeading] = await heading.allTextContents();
	await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({
		...landingScreenshot,
		path: `/artifacts/landing-${info.project.name}-dark-zh.png`,
	});
	await page.reload();
	await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
	await expect(heading).toHaveText(translatedHeading);
	await expect(page.locator("html")).toHaveClass(/dark/);
	const switcher =
		info.project.name === "desktop" ? page.getByRole("banner") : footer;
	await switcher.getByRole("button", { name: zh.navigation.language }).click();
	await expect(
		page.getByRole("menuitemradio", { name: zh.navigation.chinese }),
	).toBeChecked();
	await page
		.getByRole("menuitemradio", { name: zh.navigation.english })
		.press("Enter");
	await expect(language).toBeVisible();
	await expect(page.locator("html")).toHaveAttribute("lang", "en");
	await expect(heading).toHaveText(initialHeading);
});

test("visitors can reset their entry checklist and browse by format", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/");
	const checklist = page.locator("#checklist");
	const reset = checklist.getByRole("button", { name: en.home.reset });
	const progress = checklist.getByRole("status");
	await expect(progress).toHaveText(/\S/);
	const [initialProgress] = await progress.allTextContents();
	await expect(reset).toBeDisabled();
	await checklist.getByRole("checkbox").first().check();
	await expect(progress).not.toHaveText(initialProgress);
	await reset.click();
	await expect(checklist.getByRole("checkbox", { checked: true })).toHaveCount(
		0,
	);
	await expect(progress).toHaveText(initialProgress);
	await expect(reset).toBeDisabled();
	const examples = page.locator("#examples");
	await expect(
		examples.getByRole("link", { name: en.home.roboticsLink }),
	).toHaveAttribute("href", /discipline=cs(?:%2C|,)engineering&type=maker$/);
	await examples.getByRole("link", { name: en.home.workshopLink }).click();
	await expect(page).toHaveURL(/\/competition\?type=modeling&status=ended$/);
	await page.goBack();
	await page
		.locator("#formats")
		.getByRole("link", { name: en.home.academic })
		.click();
	await expect(page).toHaveURL(/\/competition\?type=academic$/);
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
		name: en.account.school,
		exact: true,
	});
	const primary = page.getByRole("button", {
		name: en.account.continue,
	});
	const secondary = page.getByRole("link", { name: en.account.browse });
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

test("the public header and login fit mobile and tablet viewports", async ({
	page,
}, info) => {
	test.skip(info.project.name !== "mobile", "Mobile layout regression");
	for (const width of [320, 390, 768, 1024]) {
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
	const search = page.getByRole("searchbox", {
		name: en.directory.searchLabel,
	});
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
