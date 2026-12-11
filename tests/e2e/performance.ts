import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect, type Page } from "@playwright/test";
import { waitForService } from "./ready";

const [mode, url] = process.argv.slice(2);
if ((mode !== "vite" && mode !== "production") || !url) {
	throw new Error("Usage: bun performance.ts <vite|production> <base-url>");
}
const limits =
	mode === "vite"
		? { bytes: 8 * 1024 ** 2, lcpMs: 2000, calendarMs: 2500 }
		: { bytes: 1.5 * 1024 ** 2, lcpMs: 1200, calendarMs: 2500 };
const runs = 5;
const languages = ["zh-CN", "en"] as const;

async function sample(page: Page, reload = false) {
	const client = await page.context().newCDPSession(page);
	await client.send("Network.enable");
	await client.send("Network.emulateNetworkConditions", {
		offline: false,
		latency: 10,
		downloadThroughput: 50_000_000 / 8,
		uploadThroughput: 50_000_000 / 8,
	});
	const requests = new Map<
		string,
		{ type: string; path: string; bytes: number }
	>();
	const transfer: Record<string, number> = {};
	const httpFailures: string[] = [];
	client.on("Network.responseReceived", ({ requestId, type, response }) => {
		if (/^https?:/.test(response.url)) {
			requests.set(requestId, {
				type,
				path: new URL(response.url).pathname,
				bytes: 0,
			});
		}
		if (response.status >= 400)
			httpFailures.push(`${response.status} ${new URL(response.url).pathname}`);
	});
	client.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
		const response = requests.get(requestId);
		if (response) {
			response.bytes = encodedDataLength;
			transfer[response.type] =
				(transfer[response.type] ?? 0) + encodedDataLength;
		}
	});

	try {
		const options = { waitUntil: "domcontentloaded", timeout: 60_000 } as const;
		if (reload) await page.reload(options);
		else await page.goto(url, options);
		const next = page.getByRole("button", { name: /^(下个月|Next month)$/ });
		await expect(next).toBeVisible({ timeout: 30_000 });
		await expect(page.locator("[data-calendar-loaded]").first()).toBeVisible();
		await page.evaluate(() => document.fonts.ready.then(() => undefined));
		await page.waitForLoadState("networkidle");
		if (httpFailures.length) throw new Error(httpFailures.join("\n"));
		const offRouteScripts = [...requests.values()].filter(
			({ type, path }) =>
				type === "Script" &&
				/\/(?:@tabler_icons-react\.js|react-day-picker_locale\.js|react-markdown\.js|(?:Markdown|RichEditor)(?:-[\w-]+\.js|\.tsx)|(?:@milkdown|prosemirror)[^/]*\.js)$/.test(
					path,
				),
		);
		expect(
			offRouteScripts,
			"The home page imports only its icons, locales and features",
		).toEqual([]);
		const paint = await page.evaluate(() => {
			const { readPerformance } = window as Window & {
				readPerformance: () => {
					lcpMs: number;
					contentMs: number;
					calendarMs: number;
					markersMs: number;
				};
			};
			return { ...readPerformance(), lang: document.documentElement.lang };
		});
		const result = {
			...paint,
			bytes: Object.values(transfer).reduce((a, b) => a + b, 0),
			fontBytes: transfer.Font ?? 0,
			requests: requests.size,
			largestResources: [...requests.values()]
				.sort((a, b) => b.bytes - a.bytes)
				.slice(0, 12),
			transfer,
		};
		const day = page.locator('[data-slot="calendar"] button[data-day]').first();
		const previous = await day.getAttribute("data-day");
		if (!previous) throw new Error("Calendar has no navigable day");
		await next.click();
		await expect(day).not.toHaveAttribute("data-day", previous);
		return result;
	} finally {
		await client.detach();
	}
}

if (mode === "production") await waitForService(url);
const browser = await chromium.launch();
type Sample = Awaited<ReturnType<typeof sample>>;
const samples: { language: string; cache: string; metrics: Sample }[] = [];
const failures: string[] = [];
const median = (values: number[]) =>
	[...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

try {
	for (const language of languages) {
		for (let i = 0; i < runs; i++) {
			const context = await browser.newContext({
				locale: language,
				timezoneId: "Asia/Shanghai",
				viewport: { width: 1440, height: 900 },
			});
			await context.addInitScript(() => {
				let lcpMs = 0;
				let calendarMs = 0;
				let markersMs = 0;
				let contentMs = 0;
				const observer = new PerformanceObserver((list) => {
					for (const entry of list.getEntries()) lcpMs = entry.startTime;
				});
				observer.observe({ type: "largest-contentful-paint", buffered: true });
				const dom = new MutationObserver(() => {
					const now = performance.now();
					if (
						!contentMs &&
						document.querySelector("main h1")?.getClientRects().length
					)
						contentMs = now;
					if (
						!calendarMs &&
						document
							.querySelector('[data-calendar-interactive="true"]')
							?.getClientRects().length
					)
						calendarMs = now;
					if (
						!markersMs &&
						document.querySelector("[data-calendar-loaded]")?.getClientRects()
							.length
					)
						markersMs = now;
					if (contentMs && calendarMs && markersMs) dom.disconnect();
				});
				dom.observe(document, {
					childList: true,
					subtree: true,
					attributes: true,
				});
				Object.assign(window, {
					readPerformance: () => ({ lcpMs, contentMs, calendarMs, markersMs }),
				});
			});
			try {
				const page = await context.newPage();
				const metrics = await sample(page);
				samples.push({ language, cache: "cold", metrics });
				if (
					metrics.lang !== language ||
					!metrics.lcpMs ||
					!metrics.calendarMs ||
					!metrics.contentMs ||
					!metrics.markersMs ||
					!metrics.fontBytes
				) {
					failures.push(
						`${language} cold sample ${i + 1}: incomplete metrics or incorrect locale`,
					);
				}
				if (metrics.bytes > limits.bytes || metrics.fontBytes > 600 * 1024) {
					failures.push(
						`${language} cold sample ${i + 1}: transfer budget exceeded`,
					);
				}
				if (i === runs - 1)
					samples.push({
						language,
						cache: "warm",
						metrics: await sample(page, true),
					});
			} finally {
				await context.close();
			}
		}
		const cold = samples.filter(
			(s) => s.language === language && s.cache === "cold",
		);
		const medianLcp = median(cold.map((s) => s.metrics.lcpMs));
		const medianCalendar = median(cold.map((s) => s.metrics.calendarMs));
		console.log(language, {
			medianLcp,
			medianCalendar,
			lastCold: cold.at(-1)?.metrics,
		});
		if (medianLcp > limits.lcpMs || medianCalendar > limits.calendarMs) {
			failures.push(`${language}: median timing budget exceeded`);
		}
	}
} finally {
	await browser.close();
	const directory = process.env.MATCH_PERF_ARTIFACTS ?? "/artifacts";
	await mkdir(directory, { recursive: true });
	await writeFile(
		join(directory, `performance-${mode}.json`),
		JSON.stringify(
			{
				mode,
				url,
				limits,
				fontByteLimit: 600 * 1024,
				initialNavigation: samples[0],
				samples,
				failures,
			},
			null,
			2,
		),
	);
}
if (failures.length) throw new Error(failures.join("\n"));
