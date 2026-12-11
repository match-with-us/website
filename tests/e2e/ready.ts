import { expect, request } from "@playwright/test";

export async function waitForService(baseURL: string) {
	const client = await request.newContext();
	try {
		await expect
			.poll(
				async () => {
					try {
						const response = await client.get(`${baseURL}/healthz`, {
							timeout: 2000,
						});
						return response.status();
					} catch {
						return 0;
					}
				},
				{ timeout: 60_000, intervals: [500, 1000] },
			)
			.toBe(200);
	} finally {
		await client.dispose();
	}
}

export default function ready() {
	return waitForService(process.env.BASE_URL ?? "http://app.test:8080");
}
