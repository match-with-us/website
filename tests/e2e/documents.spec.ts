import { expect, test } from "@playwright/test";

test("document navigation delivers readable pages and meaningful status codes without JavaScript", async ({
	browser,
	baseURL,
}, info) => {
	test.skip(
		info.project.name !== "desktop",
		"HTTP status codes are device-independent.",
	);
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
				const css = await page
					.locator('link[rel="stylesheet"]')
					.first()
					.getAttribute("href");
				if (!css) throw new Error("Missing stylesheet");
				const sheet = await context.request.get(css);
				expect(sheet.ok()).toBeTruthy();
				expect(sheet.headers()["cache-control"]).toContain("immutable");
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

test("early search keeps text and focus when the client attaches", async ({
	page,
}) => {
	let ready!: () => void;
	const gate = new Promise<void>((resolve) => {
		ready = resolve;
	});
	await page.route("**/assets/*.js", async (route) => {
		await gate;
		await route.continue();
	});
	await page.goto("/competition", { waitUntil: "commit" });
	const search = page.getByRole("searchbox");
	await search.fill("early search");
	ready();
	await page.waitForLoadState("networkidle");
	await expect(search).toHaveValue("early search");
	await expect(search).toBeFocused();
	await search.press("Enter");
	await expect(page).toHaveURL(/q=early(\+|%20)search/);
	await expect(
		page.locator("header a[href^='/login']").first(),
	).toHaveAttribute("href", /early/);
});
