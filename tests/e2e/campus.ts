import { expect, type Page } from "@playwright/test";
import en from "../../web/src/lib/messages/en";

export const origin = process.env.BASE_URL ?? "http://app.test:8080";

export async function campusLogin(page: Page, account: "learner" | "editor") {
	await expect(
		page.getByRole("heading", { name: en.account.signIn }),
	).toBeVisible();
	await page
		.getByRole("combobox", { name: en.account.school, exact: true })
		.click();
	await page.getByRole("option", { name: "Example University" }).click();
	await page.getByRole("button", { name: en.account.continue }).click();
	await expect(page).toHaveURL(/^http:\/\/dex\.test:5556\/dex\//);
	await page.locator("#login").fill(`${account}@example.test`);
	await page.locator("#password").fill("password");
	await page.locator("form button[type=submit]").click();
	await page.waitForURL(
		(url) => url.origin === origin && !url.pathname.startsWith("/api/"),
	);
	if (new URL(page.url()).pathname === "/settings/profile") {
		await page
			.getByRole("textbox", { name: en.account.username, exact: true })
			.fill(account);
		await page
			.getByRole("textbox", { name: en.account.displayName, exact: true })
			.fill(`Test ${account}`);
		await expect(
			page.getByRole("checkbox", {
				name: en.account.showSchool,
			}),
		).not.toBeChecked();
		await page.getByRole("button", { name: en.account.save }).click();
	}
}
