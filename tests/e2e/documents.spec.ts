import { expect, test } from "@playwright/test";

test("document navigation delivers readable pages and meaningful status codes without JavaScript", async ({
	browser,
	baseURL,
}) => {
	const context = await browser.newContext({
		baseURL,
		javaScriptEnabled: false,
		locale: "zh-CN",
	});
	try {
		const page = await context.newPage();
		for (const path of ["/", "/competition", "/login", "/privacy", "/terms"]) {
			const response = await page.goto(path);
			expect(response?.status()).toBe(200);
			await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
			await expect(page.locator("main h1")).toBeVisible();
			if (path === "/") {
				await expect(page.getByRole("grid")).toBeVisible();
				expect(
					await page.locator('a[href="/competition"]').count(),
				).toBeGreaterThan(0);
			}
			if (path === "/login")
				await expect(page.locator("footer")).toHaveCount(0);
		}
		const missing = await page.goto("/missing-reviewed-page");
		expect(missing?.status()).toBe(404);
		await expect(page.locator("main")).toContainText("404");
		const restricted = await context.request.get("/competition/new", {
			maxRedirects: 0,
		});
		expect(restricted.status()).toBe(302);
		expect(restricted.headers().location).toContain("/login?");
	} finally {
		await context.close();
	}
});

test("a slow event response leaves the landing content and month grid available", async ({
	page,
}) => {
	let release!: () => void;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	let requests = 0;
	await page.route("**/api/v1/calendar?**", async (route) => {
		requests++;
		await gate;
		await route.continue();
	});
	try {
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await expect(page.locator("main h1")).toBeVisible();
		await expect(page.getByRole("grid")).toBeVisible();
		await expect.poll(() => requests).toBe(1);
	} finally {
		release();
	}
	await expect(page.locator("[data-calendar-loaded]").first()).toBeVisible();
	expect(requests).toBe(1);
});
