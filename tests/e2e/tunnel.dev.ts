import { expect, type Page, test } from "@playwright/test";
import en from "../../web/src/lib/messages/en";

const app = "http://localhost:5173";
const alias = "http://127.0.0.1:5173";
const dex = "http://localhost:5556";

test("compressed Vite modules retain source maps and the HMR connection", async ({
	page,
	request,
}) => {
	const headers = { "Accept-Encoding": "gzip" };
	const module = await request.get("/src/pages/Home.tsx", { headers });
	expect(module.headers()["content-encoding"]).toBe("gzip");
	expect(await module.text()).toContain("sourceMappingURL=");
	const providers = await request.get("/api/v1/auth/providers", { headers });
	expect(providers.headers()["content-encoding"]).toBeUndefined();
	const missing = await request.get("/old.directory");
	expect(missing.status()).toBe(404);
	expect(await missing.text()).toMatch(
		/<meta name="robots" content="noindex"\s*\/?\s*>/,
	);

	const connected = page
		.waitForEvent(
			"websocket",
			(ws) => new URL(ws.url()).host === new URL(app).host,
		)
		.then((ws) =>
			ws.waitForEvent("framereceived", ({ payload }) =>
				String(payload).includes('"connected"'),
			),
		);
	await page.goto("/login");
	await connected;
});

async function beginLogin(page: Page, returnTo: string) {
	const path = `/login?returnTo=${encodeURIComponent(returnTo)}`;
	await page.goto(alias + path);
	await expect(page).toHaveURL(app + path);
	await page.getByRole("button", { name: en.account.continue }).click();
	await expect(page).toHaveURL((url) => url.origin === dex);
}

async function submitPassword(page: Page) {
	await page.locator("#login").fill("learner@example.test");
	await page.locator("#password").fill("password");
	await page.locator("form button[type=submit]").click();
}

test("both loopback entries and two simultaneous Dex sign-ins preserve the session", async ({
	page,
	context,
}) => {
	const start = "/api/v1/auth/login/campus?returnTo=%2Fprofile";
	const direct = await context.request.get(alias + start, { maxRedirects: 0 });
	expect(direct.status()).toBe(302);
	expect(direct.headers().location).toBe(app + start);
	expect(direct.headers()["set-cookie"]).toBeUndefined();

	const other = await context.newPage();
	await beginLogin(page, "/competition");
	await beginLogin(other, "/profile");

	const pending = (
		await context.cookies(`${app}/api/v1/auth/callback/campus`)
	).filter((c) => c.name.startsWith("mwu_login_"));
	expect(pending).toHaveLength(2);
	expect(pending.every((c) => c.httpOnly && c.sameSite === "Lax")).toBe(true);
	expect(
		(await context.cookies(`${dex}/dex/auth`)).some((c) =>
			c.name.startsWith("mwu_login_"),
		),
	).toBe(false);

	await submitPassword(page);
	await expect(page).toHaveURL(
		(url) => url.origin === app && url.pathname === "/settings/profile",
	);
	await page
		.getByLabel(en.account.username, { exact: true })
		.fill("tunnel_learner");
	await page
		.getByLabel(en.account.displayName, { exact: true })
		.fill("Tunnel Learner");
	await page.getByRole("button", { name: en.account.save }).click();
	await expect(page).toHaveURL(`${app}/competition`);

	await submitPassword(other);
	await expect(other).toHaveURL(`${app}/settings/profile`);
	const profile = await context.request.get(`${app}/api/v1/me`);
	expect((await profile.json()).user).toMatchObject({
		username: "tunnel_learner",
		realName: "Campus Learner",
	});
	const remaining = await context.cookies(`${app}/api/v1/auth/callback/campus`);
	expect(remaining.some((c) => c.name.startsWith("mwu_login_"))).toBe(false);
});

test("a callback without a transaction returns an accessible retry", async ({
	page,
}) => {
	await page.goto("/api/v1/auth/callback/campus");
	await expect(page).toHaveURL(`${app}/login?error=invalid_login_state`);
	await expect(page.getByRole("alert")).toBeVisible();
	await expect(
		page.getByRole("button", { name: en.account.continue }),
	).toBeEnabled();
});
