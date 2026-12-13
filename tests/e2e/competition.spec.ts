import { expect, test } from "@playwright/test";
import en from "../../web/src/lib/messages/en";
import zh from "../../web/src/lib/messages/zh-CN";
import { campusLogin, origin } from "./campus";

test("publish, discover, sign in, follow, edit and unpublish", async ({
	page,
	browser,
}, info) => {
	const title = `Photon Challenge ${info.project.name} ${Date.now()} 龘`;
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
	const toggle = page.getByRole("button", { name: en.navigation.sidebar });
	if (info.project.name === "desktop") {
		await toggle.click();
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await page.reload();
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await toggle.click();
	} else {
		await expect(toggle).toBeHidden();
		await expect(
			page
				.getByRole("navigation", { name: en.navigation.navigation })
				.getByRole("link", { name: en.home.following }),
		).toBeVisible();
	}
	await page
		.getByRole("textbox", { name: en.editor.title, exact: true })
		.fill(title);
	await page
		.getByRole("textbox", { name: en.editor.summary, exact: true })
		.fill(summary);
	await page
		.getByRole("textbox", { name: en.editor.organizer, exact: true })
		.fill("Physics Society");
	await page
		.getByLabel(en.editor.registration)
		.fill("https://example.test/register");
	const zone = page.getByRole("button", { name: en.editor.timeZone });
	await expect(zone).toContainText("Asia/Shanghai · UTC+08:00");
	await zone.click();
	await page.getByRole("menuitemradio", { name: /Europe\/London/ }).click();
	await expect(zone).toHaveText(/Europe\/London.*UTC\+0[01]:00/);
	await zone.press("Enter");
	await page
		.getByRole("menuitemradio", { name: /Asia\/Shanghai/ })
		.press("Enter");
	await expect(zone).toContainText("Asia/Shanghai · UTC+08:00");
	for (const endpoint of ["start", "end"]) {
		await page.locator(`#${endpoint}-date`).fill(day);
		await expect(page.locator(`#${endpoint}-time`)).toHaveValue(
			/^00:00(:00)?$/,
		);
	}
	await page.locator("#end-time").fill("23:59:59");
	await page.getByRole("checkbox", { name: "Physics", exact: true }).check();
	await page.getByRole("checkbox", { name: "Academic", exact: true }).check();
	await page
		.getByRole("textbox", { name: en.editor.sourceUrl, exact: true })
		.fill("https://example.test/notice");
	await page
		.getByRole("textbox", { name: en.editor.linkLabel, exact: true })
		.fill("Original notice");
	await page.getByRole("button", { name: en.editor.addSource }).click();
	await page
		.getByRole("textbox", {
			name: en.editor.sourceUrlNumbered.replace("{{number}}", "2"),
			exact: true,
		})
		.fill("https://example.test/rules");
	await page
		.getByRole("textbox", {
			name: en.editor.linkLabelNumbered.replace("{{number}}", "2"),
			exact: true,
		})
		.fill("Contest rules");
	const notes = page.getByRole("textbox", {
		name: en.markdown.notes,
		exact: true,
	});
	const bold = page.getByRole("button", {
		name: en.markdown.bold,
		exact: true,
	});
	if (info.project.name === "mobile") {
		await notes.click();
		await page
			.getByRole("button", { name: en.markdown.heading, exact: true })
			.click();
		await page.keyboard.insertText("Equipment");
		await page.keyboard.press("Enter");
		await page.keyboard.insertText("Bring a ");
		await bold.click();
		await page.keyboard.insertText("notebook");
		await bold.click();
		await page.keyboard.insertText(". 实验");
		await expect(notes.locator("strong")).toHaveText("notebook");
		await page.keyboard.press("Enter");
		await page
			.getByRole("button", { name: en.markdown.table, exact: true })
			.click();
		const table = notes.getByRole("table");
		await table.getByRole("cell").first().click();
		const before = await table.getByRole("row").count();
		await page
			.getByRole("button", { name: en.markdown.rowAfter, exact: true })
			.click();
		await expect(table.getByRole("row")).toHaveCount(before + 1);
		const columns = await table.getByRole("columnheader").count();
		await page
			.getByRole("button", { name: en.markdown.columnAfter, exact: true })
			.click();
		await expect(table.getByRole("columnheader")).toHaveCount(columns + 1);
	} else {
		await notes.fill("## Equipment\nBring a notebook.");
		await notes.evaluate((el) => {
			const input = el as HTMLTextAreaElement;
			const start = input.value.indexOf("notebook");
			input.setSelectionRange(start, start + "notebook".length);
		});
		await bold.click();
		const preview = page.getByRole("region", { name: en.markdown.preview });
		await expect(
			preview.getByRole("heading", { name: "Equipment" }),
		).toBeVisible();
		await expect(preview.locator("strong")).toHaveText("notebook");
	}
	await page.getByRole("button", { name: en.editor.publish }).click();
	await expect(page.getByRole("heading", { name: title })).toBeVisible();
	const back = page.getByRole("link", { name: `← ${en.detail.directory}` });
	const gap = await back.evaluate((link) => {
		const status = link.closest("main")?.querySelector("header");
		if (!status) throw new Error("Missing competition header");
		return (
			status.getBoundingClientRect().top - link.getBoundingClientRect().bottom
		);
	});
	expect(gap).toBeGreaterThanOrEqual(16);
	await expect(page.locator("time").first()).toHaveAttribute("datetime", /T/);
	const path = new URL(page.url()).pathname;
	if (info.project.name === "mobile") {
		await page.getByRole("button", { name: en.detail.follow }).click();
		await expect(
			page.getByRole("button", { name: en.detail.unfollow, exact: true }),
		).toBeVisible();
		await page.goto("/dashboard");

		await page.getByRole("button", { name: en.calendar.show }).click();
		const following = page.getByRole("button", { name: en.home.following });
		const global = page.getByRole("button", { name: en.home.global });
		const grid = page.getByRole("grid").filter({ visible: true });
		await page
			.getByRole("button", { name: en.calendar.nextMonth, exact: true })
			.click();
		const month = await grid.getAttribute("aria-label");
		await global.click();
		await following.click();
		if (!month) throw new Error("Missing month");
		await expect(grid).toHaveAttribute("aria-label", month);
		await page
			.getByRole("button", { name: en.calendar.today, exact: true })
			.click();
		await expect(
			page
				.locator("#calendar")
				.getByRole("link", { name: new RegExp(title) })
				.first(),
		).toBeVisible();
		return;
	}
	const noScript = await browser.newContext({
		baseURL: origin,
		javaScriptEnabled: false,
		locale: "en-US",
		storageState: await page.context().storageState(),
	});
	try {
		const document = await noScript.newPage();
		const profile = await document.goto("/settings/profile");
		expect(await profile?.text()).not.toContain("Campus Editor");
		await expect(
			document.getByLabel(en.account.displayName, { exact: true }),
		).toHaveValue("Test editor");
		await expect(
			document.getByRole("link", { name: new RegExp(title) }),
		).toBeVisible();
		await document.goto(`${path}/edit`);
		await expect(
			document.getByLabel(en.editor.title, { exact: true }),
		).toHaveValue(title);
		await expect(document.locator("main")).toContainText("Bring a");
		await document.goto("/settings/security");
		await expect(
			document.getByText(en.account.currentDevice, { exact: true }),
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
		expect(body).toContain(
			`<meta property="og:title" content="${title} · Match with Us"`,
		);
		expect(body).toContain("<strong>notebook</strong>");
		expect(body).toContain("https://example.test/rules");
		expect(body).not.toContain("Campus Editor");
		await guest.goto("/competition");
		await guest.getByLabel(en.directory.searchLabel).fill(title);
		await guest.getByLabel(en.directory.searchLabel).press("Enter");
		await expect(guest).toHaveURL(/\?q=/);
		const heading = guest.getByRole("heading", { name: title });
		await expect(heading).toHaveCSS("font-family", /^["']?Match Slab/);
		await guest.getByRole("link", { name: new RegExp(title) }).click();
		await expect(guest.locator("main h1")).toHaveCSS(
			"font-family",
			/^["']?Match Slab/,
		);
		await expect(
			guest.getByText(
				en.detail.publishedBy
					.replace("{{displayName}}", "Test editor")
					.replace("{{username}}", "editor"),
			),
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
			guest.getByRole("link", { name: en.detail.register }),
		).toHaveAttribute("href", "https://example.test/register");

		await guest.getByRole("link", { name: en.detail.follow }).click();
		await campusLogin(guest, "learner");
		await expect(guest).toHaveURL(origin + path);
		const forbidden = await visitor.request.get(`${path}/edit`);
		expect(forbidden.status()).toBe(403);
		expect(await forbidden.text()).toContain(
			'<meta name="robots" content="noindex"',
		);
		await guest.getByRole("button", { name: en.detail.follow }).click();
		await expect(
			guest.getByRole("button", { name: en.detail.unfollow, exact: true }),
		).toBeVisible();
		await guest.goto("/dashboard");
		await expect(
			guest
				.locator("footer")
				.filter({ has: guest.locator('a[href="/privacy"]') }),
		).toHaveCount(0);
		const calendar = guest.locator("#calendar");
		await calendar
			.getByRole("button", { name: `${day} · ${en.calendar.hasEvents}` })
			.click();
		await expect(
			guest
				.locator("main")
				.getByRole("link", { name: new RegExp(title) })
				.first(),
		).toBeVisible();
		await guest.goto("/competition?scope=personal&q=missing");
		await guest
			.getByRole("link", { name: en.directory.reset, exact: true })
			.click();
		await expect(guest).toHaveURL(/competition\?scope=personal$/);
		await expect(
			guest.locator("main").getByRole("link", { name: new RegExp(title) }),
		).toBeVisible();
		await page.getByRole("link", { name: en.editor.edit }).click();
		await page
			.getByRole("textbox", { name: en.editor.summary, exact: true })
			.fill(`${summary} Updated.`);
		await page.getByRole("button", { name: en.editor.save }).click();
		await expect(
			page.getByText(`${summary} Updated.`, { exact: true }),
		).toBeVisible();
		await page.getByRole("button", { name: en.detail.withdraw }).click();
		await page
			.getByRole("alertdialog")
			.getByRole("button", { name: en.detail.withdraw })
			.click();
		await expect(
			page.getByRole("button", { name: en.detail.republish }),
		).toBeVisible();
		expect((await visitor.request.get(path)).status()).toBe(404);
		await page.goto("/profile");
		await page.getByRole("link", { name: new RegExp(title) }).click();
		await page.getByRole("button", { name: en.detail.republish }).click();
		await expect(
			page.getByRole("button", { name: en.detail.withdraw }),
		).toBeVisible();
		expect((await visitor.request.get(path)).status()).toBe(200);
		await guest.goto("/setting");
		await expect(guest.getByText(en.account.currentDevice)).toBeVisible();
		await guest
			.locator("main")
			.getByRole("button", { name: en.account.signOut })
			.click();
		await expect(guest).toHaveURL(new URL("/", origin).href);
		await expect(guest.getByRole("searchbox")).toBeVisible();
		expect(
			(await (await visitor.request.get("/api/v1/me")).json()).user,
		).toBeNull();
	} finally {
		await visitor.close();
	}
});

test("save a private competition, publish with one deadline and find it by hashtag", async ({
	page,
	request,
}, info) => {
	const mobile = info.project.name === "mobile";
	const t = mobile ? zh : en;
	const tag = `星桥杯${Date.now()}`;
	const title = `${tag} Qualifier`;
	await page.goto("/competition/new");
	await campusLogin(page, "editor");
	await expect(page).toHaveURL(/\/competition\/new$/);
	if (mobile) {
		await page
			.context()
			.addCookies([{ name: "mwu_lang", value: "zh-CN", url: origin }]);
		await page.reload();
	}
	await page.getByLabel(t.editor.title, { exact: true }).fill(title);
	await page.locator("#registrationEnd-date").fill("2099-07-31");
	const hashtag = page.getByLabel(t.hashtags.label, { exact: true });
	await hashtag.fill(`#${tag}`);
	await hashtag.press("Enter");
	await page.getByRole("button", { name: t.editor.savePrivate }).click();
	await expect(page.getByRole("heading", { name: title })).toBeVisible();
	const path = new URL(page.url()).pathname;
	expect((await request.get(path)).status()).toBe(404);
	await page.goto("/competition?scope=authored");
	await page
		.getByRole("link", { name: t.directory.unpublished, exact: true })
		.click();
	await expect(page).toHaveURL(/published=false/);
	await page.getByRole("link", { name: new RegExp(title) }).click();
	await page.getByRole("link", { name: t.editor.edit }).click();
	await expect(page.locator("#registrationEnd-date")).toHaveValue("2099-07-31");
	await page
		.getByLabel(t.editor.summary, { exact: true })
		.fill("Open to student teams.");
	await page
		.getByLabel(t.editor.organizer, { exact: true })
		.fill("Physics Society");
	for (const id of ["tag-discipline-physics", "tag-type-academic"]) {
		await page.locator(`label[for="${id}"]`).getByRole("checkbox").check();
	}
	await page.getByRole("button", { name: t.editor.manualStatus }).click();
	await page
		.getByRole("menuitemradio", { name: t.directory.registration })
		.click();
	await page.getByRole("button", { name: t.editor.publish }).click();
	await expect(page).toHaveURL(origin + path);
	await expect(
		page.getByText(t.directory.registration, { exact: true }),
	).toBeVisible();
	await expect(page.getByText(t.detail.noSources)).toBeVisible();
	expect((await request.get(path)).status()).toBe(200);
	await page.getByRole("link", { name: `#${tag}`, exact: true }).click();
	await expect(page).toHaveURL(
		(url) => url.searchParams.get("hashtag") === tag,
	);
	await expect(page.getByRole("heading", { name: title })).toBeVisible();
	await page.goto("/competition");
	const filters = page.getByRole("button", {
		name: t.directory.filters,
		exact: true,
	});
	if (await filters.isVisible()) await filters.click();
	await hashtag.fill(tag.slice(0, -1));
	await page.getByRole("button", { name: `#${tag}`, exact: true }).click();
	await expect(page).toHaveURL(
		(url) => url.searchParams.get("hashtag") === tag,
	);
	await page.getByRole("link", { name: new RegExp(title) }).click();
	for (const name of [t.detail.withdraw, t.detail.delete]) {
		await page.getByRole("button", { name, exact: true }).click();
		await page
			.getByRole("alertdialog")
			.getByRole("button", { name, exact: true })
			.click();
		await expect(page.getByRole("alertdialog")).toHaveCount(0);
		if (name === t.detail.withdraw) {
			await expect(
				page.getByText(t.detail.private, { exact: true }),
			).toBeVisible();
			expect((await request.get(path)).status()).toBe(404);
		}
	}
	await expect(page).toHaveURL(/published=false/);
	expect((await page.request.get(path)).status()).toBe(404);
});
