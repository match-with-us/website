import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { createSession, identify } from "../../web/src/server/auth";
import { getConfig } from "../../web/src/server/config";
import { getSql } from "../../web/src/server/db";
import { MCP_SCOPE, mcpUser } from "../../web/src/server/oauth";
import { beginOAuth, callOAuth, tokenRequest } from "./oauth-helpers";

const integration = test.skipIf(
	!process.env.MATCH_TEST_DATABASE_URL || !process.env.MATCH_TEST_REDIS_URL,
);
async function member() {
	const id = await identify(getConfig().schools[0], randomUUID(), "");
	await getSql()`UPDATE users SET username=${`user_${id.slice(-12)}`}, display_name='OAuth test' WHERE id=${id}`;
	return createSession(id, "test");
}
const owner = (token: string) =>
	mcpUser(
		new Request(`${getConfig().publicUrl}/mcp`, {
			headers: { authorization: `Bearer ${token}` },
		}),
	);

integration(
	"OAuth discovery, browser-bound consent and denial keep credentials outside the review link",
	async () => {
		const path = "/.well-known/oauth-protected-resource/mcp";
		const metadata = await (await callOAuth(path)).json();
		const origin = getConfig().publicUrl;
		expect(metadata).toMatchObject({
			resource: `${origin}/mcp`,
			authorization_servers: [origin],
			scopes_supported: [MCP_SCOPE],
		});
		const issuer = await (
			await callOAuth("/.well-known/oauth-authorization-server")
		).json();
		expect(issuer).toMatchObject({
			issuer: origin,
			code_challenge_methods_supported: ["S256"],
		});
		const cookie = await member();
		const tx = await beginOAuth(cookie);
		for (const [key, value] of [
			["code_challenge_method", "plain"],
			["redirect_uri", "https://other.invalid"],
			["scope", "publish"],
			["resource", origin],
		]) {
			const params = new URLSearchParams(tx.params);
			params.set(key, value);
			expect((await callOAuth(`/oauth/authorize?${params}`)).status).toBe(400);
		}
		const info = await callOAuth(`/oauth/consent?request=${tx.request}`, {
			headers: tx.headers,
		});
		expect(await info.json()).toMatchObject({
			redirectUri: tx.params.get("redirect_uri"),
			scope: MCP_SCOPE,
		});
		expect((await tx.decide(true, { cookie })).status).toBe(403);
		expect(
			(await tx.decide(true, { origin: "https://other.invalid" })).status,
		).toBe(403);
		const denied = new URL((await (await tx.decide(false)).json()).redirect);
		expect(denied.searchParams.get("error")).toBe("access_denied");
		expect(denied.searchParams.get("iss")).toBe(origin);
		expect(denied.searchParams.get("state")).toBe(tx.params.get("state"));
		expect(denied.searchParams.has("code")).toBe(false);
		expect((await tx.decide(true)).status).toBe(404);
	},
);

integration(
	"a client registered for the authorization code alone can revoke its one access token",
	async () => {
		const tx = await beginOAuth(await member(), "client_secret_post", false);
		const issued = await (
			await tokenRequest({
				...(await tx.code()),
				client_secret: tx.client_secret,
			})
		).json();
		expect(issued.refresh_token).toBeUndefined();
		expect(await owner(issued.access_token)).toBe(tx.id);
		const revoke = await tokenRequest(
			{
				client_id: tx.client_id,
				client_secret: tx.client_secret,
				token: issued.access_token,
			},
			"/oauth/revoke",
		);
		expect(revoke.status).toBe(200);
		expect(await owner(issued.access_token)).toBeNull();
	},
);

integration(
	"S256 authorization codes are consumed once, audience is bound, refresh reuse revokes the connection",
	async () => {
		const cookie = await member();
		const invalid = await (await beginOAuth(cookie)).code();
		expect(
			(await tokenRequest({ ...invalid, code_verifier: "X".repeat(43) }))
				.status,
		).toBe(400);
		expect((await tokenRequest(invalid)).status).toBe(400);
		const tx = await beginOAuth(cookie);
		const code = await tx.code();
		expect(
			(await tokenRequest({ ...code, resource: "https://other.invalid/mcp" }))
				.status,
		).toBe(400);
		const responses = await Promise.all([
			tokenRequest(code),
			tokenRequest(code),
		]);
		expect(responses.map((r) => r.status).sort()).toEqual([200, 400]);
		const issued = await responses.find((r) => r.ok)?.json();
		expect(issued.scope).toBe(MCP_SCOPE);
		expect(await owner(issued.access_token)).toBe(tx.id);
		expect(await owner(issued.refresh_token)).toBeNull();
		const refresh = {
			grant_type: "refresh_token",
			client_id: tx.client_id,
			refresh_token: issued.refresh_token,
		};
		const rotated = await (await tokenRequest(refresh)).json();
		expect(await owner(rotated.access_token)).toBe(tx.id);
		expect(await owner(issued.access_token)).toBeNull();
		expect((await tokenRequest(refresh)).status).toBe(400);
		expect(await owner(rotated.access_token)).toBeNull();
	},
);

integration(
	"confidential clients require their registered credentials and owners alone manage connections",
	async () => {
		const tx = await beginOAuth(await member(), "client_secret_basic");
		const code = await tx.code();
		const auth = `Basic ${Buffer.from(`${tx.client_id}:${tx.client_secret}`).toString("base64")}`;
		expect((await tokenRequest(code)).ok).toBe(false);
		const token = await (await tokenRequest(code, "/oauth/token", auth)).json();
		expect(await owner(token.access_token)).toBe(tx.id);
		const connections = await (
			await callOAuth("/oauth/connections", { headers: tx.headers })
		).json();
		expect(connections).toHaveLength(1);
		expect(Object.keys(connections[0]).sort()).toEqual([
			"clientName",
			"createdAt",
			"id",
			"redirectUri",
		]);
		const other = await beginOAuth(await member());
		const path = `/oauth/connections/${connections[0].id}`;
		await callOAuth(path, { method: "DELETE", headers: other.headers });
		expect(await owner(token.access_token)).toBe(tx.id);
		expect(
			(await callOAuth(path, { method: "DELETE", headers: tx.headers })).status,
		).toBe(204);
		expect(await owner(token.access_token)).toBeNull();
		expect(
			(
				await tokenRequest(
					{ grant_type: "refresh_token", refresh_token: token.refresh_token },
					"/oauth/token",
					auth,
				)
			).status,
		).toBe(400);
	},
);
