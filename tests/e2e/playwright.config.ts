import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.BASE_URL ?? "http://app.test:8080";

export default defineConfig({
	testDir: ".",
	testMatch: "**/*.spec.ts",
	timeout: 60_000,
	expect: { timeout: 10_000 },
	workers: 1,
	outputDir: "/artifacts/results",
	reporter: [
		["list"],
		["html", { outputFolder: "/artifacts/report", open: "never" }],
	],
	globalSetup: "./ready.ts",
	use: {
		baseURL,
		locale: "en-US",
		actionTimeout: 10_000,
		navigationTimeout: 20_000,
		timezoneId: "Asia/Shanghai",
		screenshot: "only-on-failure",
		trace: "retain-on-failure",
	},
	projects: [
		{ name: "desktop", use: { ...devices["Desktop Chrome"] } },
		{
			name: "mobile",
			use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" },
		},
	],
});
