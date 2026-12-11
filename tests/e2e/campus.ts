import { expect, type Page } from "@playwright/test";

export const origin = process.env.BASE_URL ?? "http://app.test:8080";

export async function campusLogin(page: Page, account: "learner" | "editor") {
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
