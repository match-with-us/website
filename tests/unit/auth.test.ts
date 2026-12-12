import { expect, test } from "bun:test";
import { safeReturnTo } from "../../web/src/lib/return";
import { parseConfig } from "../../web/src/server/config";
import { readJSON } from "../../web/src/server/db";

test("login destinations stay local after decoding and dot-segment normalization", () => {
	expect(safeReturnTo(null)).toBe("/dashboard");
	expect(safeReturnTo("/login?returnTo=/login")).toBe("/dashboard");
	expect(safeReturnTo("/")).toBe("/");
	for (const path of [
		"https://example.org",
		"//host",
		"/%2fhost",
		"/a/..//host",
		"/%5chost",
		"/%0a",
		"/\\host",
	]) {
		expect(safeReturnTo(path)).toBe("/");
	}
	const local = "/competition?scope=personal&q=a%2Fb#results";
	expect(safeReturnTo(local)).toBe(local);
});

test("OIDC configuration preserves literal secrets and enforces production origins and scopes", () => {
	const yaml = `
public_url: https://app.test
database_url: postgres://localhost/test
redis_url: redis://localhost:6379
schools:
  - key: campus
    name_zh: 测试大学
    name_en: Test University
    issuer: https://example.test/sso
    client_id: '\${MWU_CONFIG_CLIENT}'
    client_secret: 'literal$dollar'
    scopes: [openid, offline_access, profile]
`;
	process.env.MWU_CONFIG_CLIENT = "id: #literal";
	try {
		expect(parseConfig(yaml).schools[0]).toMatchObject({
			clientId: "id: #literal",
			clientSecret: "literal$dollar",
			scopes: ["openid", "profile"],
		});
		expect(() =>
			parseConfig(yaml.replace("https://app", "http://app")),
		).toThrow();
		expect(() => parseConfig(yaml.replace("openid, ", ""))).toThrow();
	} finally {
		delete process.env.MWU_CONFIG_CLIENT;
	}
	expect(() => parseConfig(yaml)).toThrow("MWU_CONFIG_CLIENT");
});

test("the JSON limit applies to streamed input without a Content-Length", async () => {
	const request = new Request("https://app.test", {
		method: "POST",
		headers: { "Content-Type": "application/json; charset=utf-8" },
		body: JSON.stringify("x".repeat(512 * 1024)),
	});
	await expect(readJSON(request)).rejects.toMatchObject({ status: 413 });
});
