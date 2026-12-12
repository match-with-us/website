import { expect, test } from "@playwright/test";
import { campusLogin } from "./campus";

test("the public home and private agenda have distinct URLs and a single active workspace link", async ({
	page,
}, info) => {
	await page.goto("/dashboard");
	await expect(page).toHaveURL(/\/login\?returnTo=%2Fdashboard$/);
	await campusLogin(page, "learner");
	await expect(page).toHaveURL(/\/dashboard$/);
	await page.getByRole("link", { name: "Match with Us" }).click();
	await expect(page).toHaveURL(new URL("/", page.url()).href);
	await expect(page.getByRole("searchbox")).toBeVisible();
	await expect(page.getByRole("contentinfo")).toBeVisible();
	await expect(page.locator("#share a")).toHaveAttribute(
		"href",
		"/competition/new",
	);
	await page
		.getByRole("banner")
		.getByRole("link", { name: "Dashboard" })
		.click();
	await expect(
		page.getByRole("heading", { name: "My schedule" }),
	).toBeVisible();
	await expect(page.getByRole("contentinfo")).toHaveCount(0);
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({
		path: `/artifacts/dashboard-${info.project.name}.png`,
		fullPage: true,
	});

	const nav = page.getByRole("navigation", { name: "Navigation", exact: true });
	const current = nav.locator('[aria-current="page"]');
	await expect(current).toHaveAccessibleName("Dashboard");
	for (const name of ["Competitions", "Following", "My publications"]) {
		await nav.getByRole("link", { name, exact: true }).click();
		await expect(current).toHaveCount(1);
		await expect(current).toHaveAccessibleName(name);
		const heading = name === "Competitions" ? "Competition directory" : name;
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
		await expect(page).toHaveTitle(`${heading} · Match with Us`);
		await expect(page.locator('a[href="/competition/new"]')).toHaveCount(1);
	}
	const search = page.getByRole("searchbox");
	await search.fill("single selection");
	await search.press("Enter");
	await expect(page).toHaveURL(/scope=authored.*q=single/);
	await expect(current).toHaveAccessibleName("My publications");
	await page.goBack();
	await expect(page).toHaveURL(/scope=authored$/);
	await page.goBack();
	await expect(current).toHaveAccessibleName("Following");
});
