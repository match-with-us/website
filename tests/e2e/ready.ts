import { expect, request } from "@playwright/test";

export default async function ready() {
	const client = await request.newContext();
	try {
		await expect
			.poll(
				async () => {
					try {
						const response = await client.get(
							`${process.env.BASE_URL ?? "http://app.test:8080"}/healthz`,
							{ timeout: 2000 },
						);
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
