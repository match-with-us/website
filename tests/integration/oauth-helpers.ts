import { expect } from "bun:test";
import { createHash, randomBytes } from "node:crypto";
import { requireUser } from "../../web/src/server/auth";
import { getConfig } from "../../web/src/server/config";
import { handleOAuth, MCP_SCOPE } from "../../web/src/server/oauth";

export function callOAuth(path: string, options?: RequestInit) {
	return handleOAuth(new Request(getConfig().publicUrl + path, options));
}

export function tokenRequest(
	body: Record<string, string>,
	path = "/oauth/token",
	authorization?: string,
) {
	return callOAuth(path, {
		method: "POST",
		headers: authorization ? { authorization } : {},
		body: new URLSearchParams(body),
	});
}

export async function beginOAuth(
	cookie: string,
	method = "none",
	refreshable = true,
) {
	const origin = getConfig().publicUrl;
	const id = await requireUser(new Request(origin, { headers: { cookie } }));
	const redirect_uri = "http://127.0.0.1:46112/callback";
	const registered = await callOAuth("/oauth/register", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			client_name: "Example client",
			redirect_uris: [redirect_uri],
			grant_types: refreshable
				? ["authorization_code", "refresh_token"]
				: ["authorization_code"],
			token_endpoint_auth_method: method,
		}),
	});
	expect(registered.status).toBe(201);
	const { client_id, client_secret } = await registered.json();
	const code_verifier = randomBytes(32).toString("base64url");
	const resource = `${origin}/mcp`;
	const params = new URLSearchParams({
		response_type: "code",
		client_id,
		redirect_uri,
		resource,
		scope: MCP_SCOPE,
		state: "example_state",
		code_challenge_method: "S256",
		code_challenge: createHash("sha256")
			.update(code_verifier)
			.digest("base64url"),
	});
	const start = await callOAuth(`/oauth/authorize?${params}`);
	expect(start.status).toBe(302);
	const proof = start.headers.get("set-cookie")?.split(";")[0];
	const request = new URL(
		start.headers.get("location") ?? "",
		origin,
	).searchParams.get("request");
	const headers = {
		cookie: `${cookie}; ${proof}`,
		origin,
		"X-Match-User": id,
		"Content-Type": "application/json",
	};
	const decide = (allow: boolean, overrides = {}) =>
		callOAuth("/oauth/consent", {
			method: "POST",
			headers: { ...headers, ...overrides },
			body: JSON.stringify({ allow, request }),
		});
	async function code() {
		const approved = await decide(true);
		expect(approved.status).toBe(200);
		const { redirect } = await approved.json();
		const code = new URL(redirect).searchParams.get("code");
		if (!code) throw new Error("Expected authorization code");
		return {
			grant_type: "authorization_code",
			client_id,
			code_verifier,
			redirect_uri,
			code,
			resource,
		};
	}
	return {
		request,
		params,
		id,
		headers,
		client_id,
		client_secret,
		decide,
		code,
	};
}

export async function authorizeMcp(cookie: string): Promise<string> {
	const session = await beginOAuth(cookie);
	const response = await tokenRequest(await session.code());
	expect(response.status).toBe(200);
	return (await response.json()).access_token;
}
