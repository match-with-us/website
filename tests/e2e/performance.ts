import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
	type BrowserContext,
	chromium,
	expect,
	type Page,
} from "@playwright/test";
import en from "../../web/src/lib/messages/en";
import zh from "../../web/src/lib/messages/zh-CN";
import { campusLogin, origin } from "./campus";
import { waitForService } from "./ready";

declare global {
	interface Window {
		startupTasks: number[];
	}
}

const [mode, url] = process.argv.slice(2);
if ((mode !== "vite" && mode !== "production") || !url) {
	throw new Error("Usage: bun performance.ts <vite|production> <base-url>");
}
const production = mode === "production";
const limits = {
	homeBytes: production ? 800_000 : 8 * 1024 ** 2,
	fontBytes: 450_000,
};
const devices = [
	{ name: "desktop", width: 1440, height: 900, latency: 10, mbps: 50, cpu: 1 },
	{ name: "mobile", width: 390, height: 844, latency: 50, mbps: 10, cpu: 4 },
];
const titles = [
	"全国大学生数学建模竞赛",
	"中国大学生计算机设计大赛",
	"全国大学生光电设计竞赛",
	"挑战杯全国大学生课外学术科技作品竞赛",
];
const query = "数学建模";

async function seed(context: BrowserContext, ids: string[]) {
	if (url !== "http://app.test:8080" || origin !== url) {
		throw new Error(
			"The publishing benchmark requires the isolated Compose application.",
		);
	}
	const page = await context.newPage();
	await page.goto("/login?returnTo=%2Fcompetition");
	await campusLogin(page, "editor");
	await expect(page).toHaveURL(`${url}/competition`);
	await page.close();
	const today = new Intl.DateTimeFormat("sv-SE", {
		timeZone: "Asia/Shanghai",
	}).format(new Date());
	for (const [index, title] of titles.entries()) {
		const response = await context.request.post("/api/v1/competitions", {
			data: {
				title,
				summary: "高校团队交流与创新实践",
				organizer: "大学生科技创新协会",
				start: { at: `${today}T00:00:00+08:00` },
				end: {
					at: new Date(Date.now() + (index + 10) * 60_000).toISOString(),
				},
				sources: [{ url: `${url}/competition` }],
				tags: { discipline: ["math"], type: ["academic"] },
			},
		});
		expect(response.status()).toBe(201);
		ids.push((await response.json()).id);
	}
}

async function monitor(page: Page, device: (typeof devices)[number]) {
	const client = await page.context().newCDPSession(page);
	await client.send("Network.enable");
	await client.send("Network.emulateNetworkConditions", {
		offline: false,
		latency: device.latency,
		downloadThroughput: (device.mbps * 1e6) / 8,
		uploadThroughput: (device.mbps * 1e6) / 8,
	});
	await client.send("Emulation.setCPUThrottlingRate", { rate: device.cpu });
	const requests = new Map<string, string>();
	let transfer: Record<string, number> = {};
	const failures: string[] = [];
	page.on("pageerror", (error) => failures.push(error.message));
	client.on("Network.responseReceived", ({ requestId, type, response }) => {
		if (!/^https?:/.test(response.url)) return;
		const path = new URL(response.url).pathname;
		requests.set(requestId, type);
		if (response.status >= 400) failures.push(`${response.status} ${path}`);
		if (
			type === "Script" &&
			/(?:RichEditor|CompetitionForm|milkdown|prosemirror)/i.test(path)
		)
			failures.push(path);
	});
	client.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
		const type = requests.get(requestId);
		if (type) transfer[type] = (transfer[type] ?? 0) + encodedDataLength;
	});
	// Freeze each phase before the next navigation mutates the CDP counters.
	function snapshot() {
		const bytes = Object.values(transfer).reduce((a, b) => a + b, 0);
		const result = { bytes, requests: requests.size, transfer };
		requests.clear();
		transfer = {};
		return result;
	}

	return { snapshot, failures };
}

async function lastFontDownload(page: Page) {
	return page.evaluate(async () => {
		await document.fonts.ready;
		return Math.max(
			0,
			...performance
				.getEntriesByType("resource")
				.filter((entry) => entry.name.endsWith(".woff2"))
				.map((entry) => (entry as PerformanceResourceTiming).responseEnd),
		);
	});
}

async function directDirectory(page: Page, device: (typeof devices)[number]) {
	const { snapshot, failures } = await monitor(page, device);
	await page.goto(`${url}/competition`, { waitUntil: "commit" });
	await expect(page.getByRole("heading", { name: titles[0] })).toBeVisible();
	const firstResultMs = await page.evaluate(() => performance.now());
	await page.waitForLoadState("networkidle");
	const fontsReadyMs = await lastFontDownload(page);
	const transfer = snapshot();
	expect(failures).toEqual([]);
	expect(transfer.transfer.Font).toBeGreaterThan(0);
	expect(transfer.transfer.Font).toBeLessThan(limits.fontBytes);
	return { device: device.name, firstResultMs, fontsReadyMs, ...transfer };
}

async function sample(
	page: Page,
	device: (typeof devices)[number],
	locale: string,
) {
	const { snapshot, failures } = await monitor(page, device);
	await page.addInitScript(() => {
		const tasks: number[] = [];
		new PerformanceObserver((entries) => {
			for (const entry of entries.getEntries()) tasks.push(entry.duration);
		}).observe({ type: "longtask" });
		window.startupTasks = tasks;
	});
	await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
	const search = page.getByRole("searchbox");
	await search.click();
	await search.fill(query);
	const inputMs = await page.evaluate(() => performance.now());
	await page.waitForLoadState("networkidle");
	await expect(search).toHaveValue(query);
	await expect(page.locator("html")).toHaveAttribute("lang", locale);
	if (production)
		await expect(page.getByRole("heading", { name: titles[0] })).toBeVisible();
	const paintMs = await page.evaluate(
		() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
	);
	expect(paintMs).toBeGreaterThan(0);
	const fontsReadyMs = await lastFontDownload(page);
	const home = snapshot();
	const longTasks = await page.evaluate(() => window.startupTasks);

	const start = performance.now();
	await page.locator("search button[type=submit]").click();
	await page.waitForURL(
		(target) =>
			target.pathname === "/competition" &&
			target.searchParams.get("q") === query,
	);
	const messages = locale === "zh-CN" ? zh : en;
	await page
		.getByRole("heading", { level: 1, name: messages.detail.directory })
		.waitFor();
	const result = production
		? page.getByRole("link", { name: new RegExp(titles[0]) })
		: page.getByText(messages.directory.empty);
	await expect(result).toBeVisible();
	const resultMs = performance.now() - start;
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	const directory = snapshot();
	expect(failures).toEqual([]);
	return {
		paintMs,
		inputMs,
		resultMs,
		fontsReadyMs,
		longTasks,
		home,
		directory,
	};
}

await waitForService(url);
const browser = await chromium.launch();
const owner = await browser.newContext({ baseURL: url, locale: "en-US" });
const ids: string[] = [];
const direct: Awaited<ReturnType<typeof directDirectory>>[] = [];
const samples: Array<
	Awaited<ReturnType<typeof sample>> & {
		device: string;
		locale: string;
		cache: string;
	}
> = [];
const failures: string[] = [];
function percentiles(values: number[]) {
	const sorted = values.sort((a, b) => a - b);
	const at = (q: number) =>
		Math.round(sorted[Math.ceil(q * sorted.length) - 1]);
	return { p50: at(0.5), p75: at(0.75), max: at(1) };
}
try {
	if (production) await seed(owner, ids);
	for (const device of production ? devices : devices.slice(0, 1)) {
		const options = {
			timezoneId: "Asia/Shanghai",
			viewport: { width: device.width, height: device.height },
			isMobile: device.name === "mobile",
		};
		// Separate cold visits keep the populated directory comparable with the handover baseline.
		if (production) {
			for (let i = 0; i < 3; i++) {
				const page = await browser.newPage({ ...options, locale: "zh-CN" });
				direct.push(await directDirectory(page, device));
				await page.close();
			}
		}
		for (const locale of ["zh-CN", "en"]) {
			for (let i = 0; i < (production ? 5 : 2); i++) {
				const context = await browser.newContext({ ...options, locale });
				try {
					for (const cache of ["cold", "warm"]) {
						const page = await context.newPage();
						const result = await sample(page, device, locale);
						samples.push({ device: device.name, locale, cache, ...result });
						const fonts =
							(result.home.transfer.Font ?? 0) +
							(result.directory.transfer.Font ?? 0);
						if (
							result.home.bytes > limits.homeBytes ||
							fonts > limits.fontBytes ||
							(cache === "cold" && !fonts)
						)
							failures.push(
								`${device.name} ${locale} ${cache}: home ${result.home.bytes}, fonts ${fonts}`,
							);
						await page.close();
					}
				} finally {
					await context.close();
				}
			}
			for (const cache of ["cold", "warm"]) {
				const rows = samples.filter(
					(s) =>
						s.device === device.name &&
						s.cache === cache &&
						s.locale === locale,
				);
				console.log(device.name, locale, cache, {
					fontsReadyMs: percentiles(rows.map((s) => s.fontsReadyMs)),
					paintMs: percentiles(rows.map((s) => s.paintMs)),
					inputMs: percentiles(rows.map((s) => s.inputMs)),
					longestTaskMs: percentiles(
						rows.map((s) => Math.max(0, ...s.longTasks)),
					),
					resultMs: percentiles(rows.map((s) => s.resultMs)),
					homeBytes: percentiles(rows.map((s) => s.home.bytes)),
					directoryBytes: percentiles(rows.map((s) => s.directory.bytes)),
				});
			}
		}
	}
} catch (error) {
	failures.push(String(error));
	throw error;
} finally {
	const directory = process.env.MATCH_PERF_ARTIFACTS ?? "/artifacts";
	await mkdir(directory, { recursive: true });
	await writeFile(
		join(directory, `performance-${mode}.json`),
		JSON.stringify(
			{ mode, url, limits, devices, direct, samples, failures },
			null,
			2,
		),
	);
	for (const id of ids)
		await owner.request.put(`/api/v1/competitions/${id}/withdrawal`);
	if (ids.length) await owner.request.post("/api/v1/auth/logout");
	await browser.close();
}
if (failures.length) throw new Error(failures.join("\n"));
