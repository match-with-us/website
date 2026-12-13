import { createHash, randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import en from "../../web/src/lib/messages/en";
import { campusLogin, origin } from "./campus";

test("authorize an assistant, open an unpublished import and revoke access", async ({
	page,
	request,
}, info) => {
	const resource = `${origin}/mcp`;
	const challenge = await request.post("/mcp", { data: {} });
	expect(challenge.status()).toBe(401);
	const discovery = await request.get(
		"/.well-known/oauth-protected-resource/mcp",
	);
	expect((await discovery.json()).resource).toBe(resource);
	const config = await (
		await request.get("/.well-known/oauth-authorization-server")
	).json();
	const redirect_uri = "https://assistant.example.test/callback";
	const name = `Assistant ${info.project.name}`;
	const registration = await request.post(config.registration_endpoint, {
		data: {
			client_name: name,
			redirect_uris: [redirect_uri],
			token_endpoint_auth_method: "none",
		},
	});
	expect(registration.status()).toBe(201);
	const { client_id } = await registration.json();
	const code_verifier = randomBytes(32).toString("base64url");
	const state = randomUUID();
	const params = new URLSearchParams({
		response_type: "code",
		client_id,
		redirect_uri,
		state,
		resource,
		code_challenge_method: "S256",
		code_challenge: createHash("sha256")
			.update(code_verifier)
			.digest("base64url"),
	});
	await page.route(`${redirect_uri}**`, (route) =>
		route.fulfill({ body: "OK" }),
	);
	await page.goto(`${config.authorization_endpoint}?${params}`);
	await campusLogin(page, "editor");
	await expect(page.getByText(name, { exact: true })).toBeVisible();
	await expect(page.getByText(redirect_uri, { exact: true })).toBeVisible();
	await page.screenshot({
		path: `/artifacts/${info.project.name}-consent.png`,
	});
	await page.getByRole("button", { name: en.imports.approve }).click();
	await page.waitForURL(`${redirect_uri}**`);
	const returned = new URL(page.url()).searchParams;
	expect(returned.get("state")).toBe(state);
	const response = await request.post(config.token_endpoint, {
		form: {
			grant_type: "authorization_code",
			client_id,
			code_verifier,
			redirect_uri,
			resource,
			code: returned.get("code") ?? "",
		},
	});
	expect(response.status()).toBe(200);
	const { access_token } = await response.json();
	const headers = {
		authorization: `Bearer ${access_token}`,
		accept: "application/json, text/event-stream",
	};
	const title = `MCP ${randomUUID()}`;
	const imported = await request.post(resource, {
		headers,
		data: {
			jsonrpc: "2.0",
			id: 1,
			method: "tools/call",
			params: {
				name: "create_unpublished_competitions",
				arguments: {
					retryKey: randomUUID(),
					competitions: [
						{
							title,
							hashtags: ["Example2026"],
							review: "Verify official dates",
						},
					],
				},
			},
		},
	});
	expect(imported.status()).toBe(200);
	const { editUrl } = (await imported.json()).result.structuredContent
		.competitions[0];
	await page.goto(editUrl);
	await expect(
		page.getByRole("textbox", { name: en.editor.title, exact: true }),
	).toHaveValue(title);
	await expect(page.getByText("Verify official dates")).toBeVisible();
	expect(
		(
			await request.get(new URL(editUrl).pathname.replace("/edit", ""))
		).status(),
	).toBe(404);
	await page.screenshot({
		path: `/artifacts/${info.project.name}-review.png`,
		fullPage: true,
	});
	await page.goto("/settings/security");
	await expect(page.getByText(name, { exact: true })).toBeVisible();
	await page.getByRole("button", { name: en.imports.disconnect }).click();
	await expect(page.getByText(name, { exact: true })).toHaveCount(0);
	expect((await request.post(resource, { headers, data: {} })).status()).toBe(
		401,
	);
	await page.goto("/competition/new");
	await page.locator("summary").filter({ hasText: en.imports.title }).click();
	await expect(page.getByText(resource, { exact: true })).toBeVisible();
	await page.screenshot({ path: `/artifacts/${info.project.name}-import.png` });
});
