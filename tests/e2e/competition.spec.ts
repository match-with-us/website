import { expect, test, type Page } from "@playwright/test";

const origin = process.env.BASE_URL ?? "http://app.test:8080";

async function campusLogin(page: Page, account: "learner" | "editor") {
	await expect(
		page.getByRole("heading", { name: "University sign-in" }),
	).toBeVisible();
	await page.getByRole("combobox", { name: "University", exact: true }).click();
	await page.getByRole("option", { name: "Example University" }).click();
	await page.getByRole("button", { name: "Continue with university" }).click();
	await expect(page).toHaveURL(/^http:\/\/dex\.test:5556\/dex\//);
	await page.locator("#login").fill(`${account}@example.test`);
	await page.locator("#password").fill("password");
	await page.locator("form button[type=submit]").click();
	await page.waitForURL(
		(url) => url.origin === origin && !url.pathname.startsWith("/api/"),
	);
	if (new URL(page.url()).pathname === "/settings/profile") {
		await page
			.getByRole("textbox", { name: "Username", exact: true })
			.fill(account);
		await page
			.getByRole("textbox", { name: "Display name", exact: true })
			.fill(`Test ${account}`);
		await expect(
			page.getByRole("checkbox", {
				name: "Show my university on public listings",
			}),
		).not.toBeChecked();
		await page.getByRole("button", { name: "Save profile" }).click();
	}
}

test("publish, discover, sign in, follow, edit and withdraw", async ({
	page,
	browser,
}, info) => {
	const title = `Photon Challenge ${info.project.name} 龘`;
	const summary = "Compare diffraction measurements with university teams.";
	const day = new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Shanghai",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(new Date());

	await page.goto("/competition/new");
	await campusLogin(page, "editor");
	await expect(page).toHaveURL(/\/competition\/new$/);
	const sidebar = page.locator("#workspace-sidebar");
	const toggle = page.getByRole("button", { name: "Toggle sidebar" });
	if (info.project.name === "desktop") {
		await expect(
			sidebar.getByRole("button", { name: "Toggle sidebar" }),
		).toHaveCount(0);
		await expect(toggle).toHaveAttribute("aria-expanded", "true");
		for (const expanded of [true, false]) {
			await expect
				.poll(async () => {
					const [rail, button, main] = await Promise.all([
						sidebar.boundingBox(),
						toggle.boundingBox(),
						page.locator("main").boundingBox(),
					]);
					return (
						!!rail &&
						!!button &&
						!!main &&
						button.x >= rail.x + rail.width - 1 &&
						button.y + button.height <= main.y + 1
					);
				})
				.toBe(true);
			await toggle.click();
			await expect(toggle).toHaveAttribute("aria-expanded", String(!expanded));
		}
		await page.evaluate(() => window.scrollBy(0, window.innerHeight));
		await expect
			.poll(async () => (await toggle.boundingBox())?.y ?? 0)
			.toBeLessThan(0);
		await page.evaluate(() => window.scrollTo(0, 0));
	} else {
		await expect(sidebar).toBeHidden();
		await expect(toggle).toBeHidden();
		await expect(
			page.getByRole("navigation", { name: "Navigation" }).getByRole("link"),
		).toHaveCount(4);
	}
	await page.getByRole("textbox", { name: "Title", exact: true }).fill(title);
	await page
		.getByRole("textbox", { name: "Summary", exact: true })
		.fill(summary);
	await page
		.getByRole("textbox", { name: "Organizer", exact: true })
		.fill("Physics Society");
	await page
		.getByLabel("Registration URL")
		.fill("https://example.test/register");
	const zone = page.getByRole("button", { name: "Event time zone" });
	await zone.click();
	await page
		.getByRole("menuitemradio", { name: /Asia\/Shanghai.*UTC\+08:00/ })
		.click();
	await expect(zone).toContainText("Asia/Shanghai");
	const [year, month, date] = day.split("-");
	for (const endpoint of ["start", "end"]) {
		await page.locator(`#${endpoint}-year`).fill(year);
		await page.locator(`#${endpoint}-month`).fill(month);
		await page.locator(`#${endpoint}-day`).fill(date);
	}
	await page.getByRole("checkbox", { name: "Physics", exact: true }).check();
	await page.getByRole("checkbox", { name: "Academic", exact: true }).check();
	await page
		.getByRole("textbox", { name: "Source URL", exact: true })
		.fill("https://example.test/notice");
	await page
		.getByRole("textbox", { name: "Link label", exact: true })
		.fill("Original notice");
	await page.getByRole("button", { name: "Add source" }).click();
	await page
		.getByRole("textbox", { name: "Source URL 2", exact: true })
		.fill("https://example.test/rules");
	await page
		.getByRole("textbox", { name: "Link label 2", exact: true })
		.fill("Contest rules");
	await page
		.getByLabel("Markdown notes")
		.fill("## Equipment\nBring a **notebook**.");
	await expect(
		page
			.getByRole("region", { name: "Preview" })
			.getByRole("heading", { name: "Equipment" }),
	).toBeVisible();
	await page.getByRole("button", { name: "Publish competition" }).click();
	await expect(page.getByRole("heading", { name: title })).toBeVisible();
	const rareGlyphFaces = await page.evaluate(async () => {
		const faces = await document.fonts.load('600 24px "Match Serif"', "龘");
		return faces.map((face) => face.status);
	});
	expect(rareGlyphFaces).toContain("loaded");
	const path = new URL(page.url()).pathname;
	const noScript = await browser.newContext({
		baseURL: origin,
		javaScriptEnabled: false,
		locale: "en-US",
		storageState: await page.context().storageState(),
	});
	try {
		const document = await noScript.newPage();
		await document.goto("/settings/profile");
		await expect(
			document.getByLabel("Display name", { exact: true }),
		).toHaveValue("Test editor");
		await expect(
			document.getByRole("link", { name: new RegExp(title) }),
		).toBeVisible();
		await document.goto(path + "/edit");
		await expect(document.getByLabel("Title", { exact: true })).toHaveValue(
			title,
		);
		await expect(document.locator("main")).toContainText("Bring a");
		await document.goto("/settings/security");
		await expect(
			document.getByText("Current device", { exact: true }),
		).toBeVisible();
	} finally {
		await noScript.close();
	}
	const visitor = await browser.newContext({
		baseURL: origin,
		viewport: page.viewportSize(),
		locale: "en-US",
		timezoneId: "Asia/Shanghai",
	});
	try {
		const guest = await visitor.newPage();
		const share = await visitor.request.get(path);
		expect(share.status()).toBe(200);
		const body = await share.text();
		expect(body).toContain(`<meta property="og:title" content="${title}"`);
		expect(body).toContain("<strong>notebook</strong>");
		expect(body).toContain("https://example.test/rules");
		expect(body).not.toContain("Campus Editor");
		await guest.goto("/competition");
		await guest.getByLabel("Search competitions").fill(title);
		await guest.getByLabel("Search competitions").press("Enter");
		await guest.getByRole("link", { name: new RegExp(title) }).click();
		await expect(
			guest.getByText(/Published by Test editor · @editor/),
		).toBeVisible();
		await expect(
			guest.getByText("Example University", { exact: false }),
		).toHaveCount(0);
		await expect(
			guest.getByText("Campus Editor", { exact: false }),
		).toHaveCount(0);
		await expect(
			guest.getByRole("link", { name: "Contest rules" }),
		).toHaveAttribute("href", "https://example.test/rules");
		await expect(
			guest.getByRole("link", { name: "Register with organizer" }),
		).toHaveAttribute("href", "https://example.test/register");

		await guest.getByRole("link", { name: "Follow competition" }).click();
		await campusLogin(guest, "learner");
		await expect(guest).toHaveURL(origin + path);
		const forbidden = await visitor.request.get(path + "/edit");
		expect(forbidden.status()).toBe(403);
		expect(await forbidden.text()).toContain(
			'<meta name="robots" content="noindex">',
		);
		await guest.getByRole("button", { name: "Follow competition" }).click();
		await expect(
			guest.getByRole("button", { name: "Unfollow", exact: true }),
		).toBeVisible();
		await guest.goto("/");
		await expect(
			guest
				.locator("footer")
				.filter({ has: guest.locator('a[href="/privacy"]') }),
		).toHaveCount(0);
		if (info.project.name === "mobile") {
			const following = guest.getByRole("tab", { name: "Following" });
			const global = guest.getByRole("tab", { name: "All competitions" });
			const grid = guest.getByRole("grid").filter({ visible: true });
			await guest.getByRole("button", { name: "Next month" }).click();
			const month = await grid.getAttribute("aria-label");
			await global.click();
			await following.click();
			await expect(grid).toHaveAttribute("aria-label", month!);
			await guest.getByRole("button", { name: "Today", exact: true }).click();
		}
		const personal = guest
			.locator("section")
			.filter({
				has: guest.getByRole("heading", { name: "Following", exact: true }),
			})
			.first();
		const calendar = personal
			.getByRole("region", { name: "Competition calendar" })
			.first();
		await expect(
			calendar.getByRole("button", { name: `${day} · Has events` }),
		).toBeVisible();
		await expect(
			calendar.getByRole("link", { name: new RegExp(`Starts.*${title}`) }),
		).toBeVisible();
		await expect(
			calendar.getByRole("link", { name: new RegExp(`Ends.*${title}`) }),
		).toBeVisible();

		await page.getByRole("link", { name: "Edit competition" }).click();
		await page
			.getByRole("textbox", { name: "Summary", exact: true })
			.fill(summary + " Updated.");
		await page.getByRole("button", { name: "Save changes" }).click();
		await expect(
			page.getByText(summary + " Updated.", { exact: true }),
		).toBeVisible();
		await page.getByRole("button", { name: "Withdraw competition" }).click();
		await page
			.getByRole("alertdialog")
			.getByRole("button", { name: "Withdraw competition" })
			.click();
		await expect(page.getByRole("button", { name: "Republish" })).toBeVisible();
		expect((await visitor.request.get(path)).status()).toBe(404);
		await page.goto("/profile");
		await page.getByRole("link", { name: new RegExp(title) }).click();
		await page.getByRole("button", { name: "Republish" }).click();
		await expect(
			page.getByRole("button", { name: "Withdraw competition" }),
		).toBeVisible();
		expect((await visitor.request.get(path)).status()).toBe(200);
		await guest.goto("/setting");
		await expect(guest.getByText("Current device")).toBeVisible();
		await guest.getByRole("button", { name: "Sign out" }).click();
		await expect(guest.getByRole("heading", { level: 1 })).toContainText(
			"Find your next",
		);
		expect(
			(await (await visitor.request.get("/api/v1/me")).json()).user,
		).toBeNull();
	} finally {
		await visitor.close();
	}
});
