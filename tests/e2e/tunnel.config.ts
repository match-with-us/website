import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: ".",
	testMatch: "tunnel.dev.ts",
	workers: 1,
	timeout: 90_000,
	outputDir: "/artifacts/tunnel-results",
	use: {
		baseURL: "http://localhost:5173",
		locale: "en-US",
		screenshot: "only-on-failure",
	},
});
