import { expect, test } from "bun:test";
import { createSession, identify } from "../../web/src/server/auth";
import { getConfig } from "../../web/src/server/config";
import { getSql } from "../../web/src/server/db";
import { handleMcp } from "../../web/src/server/mcp";
import { authorizeMcp, callOAuth } from "./oauth-helpers";

const integration = test.skipIf(
	!process.env.MATCH_TEST_DATABASE_URL || !process.env.MATCH_TEST_REDIS_URL,
);

integration(
	"remote MCP discovers two scoped tools, saves independent private competitions and honors revocation",
	async () => {
		const config = getConfig();
		const owner = await identify(
			config.schools[0],
			crypto.randomUUID(),
			"MCP author",
		);
		await getSql()`UPDATE users SET username=${`mcp_${crypto.randomUUID().slice(0, 8)}`},display_name='Editor' WHERE id=${owner}`;
		const cookie = await createSession(owner, "mcp");
		const token = await authorizeMcp(cookie);
		function rpc(
			method: string,
			params: object = {},
			authorization = `Bearer ${token}`,
		) {
			return handleMcp(
				new Request(`${config.publicUrl}/mcp`, {
					method: "POST",
					headers: {
						authorization,
						cookie,
						accept: "application/json, text/event-stream",
						"content-type": "application/json",
					},
					body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
				}),
			);
		}
		const unauthorized = await rpc("tools/list", {}, "");
		expect(unauthorized.status).toBe(401);
		expect(unauthorized.headers.get("WWW-Authenticate")).toContain(
			"/.well-known/oauth-protected-resource/mcp",
		);
		const init = await (
			await rpc("initialize", {
				protocolVersion: "2025-11-25",
				capabilities: {},
				clientInfo: { name: "integration", version: "1" },
			})
		).json();
		expect(init.result.capabilities.tools).toBeDefined();
		const listed = await (await rpc("tools/list")).json();
		expect(
			listed.result.tools.map((t: { name: string }) => t.name).sort(),
		).toEqual([
			"create_unpublished_competitions",
			"get_competition_requirements",
		]);
		const requirements = await (
			await rpc("tools/call", {
				name: "get_competition_requirements",
				arguments: {},
			})
		).json();
		expect(
			requirements.result.structuredContent.tags.map(
				(t: { key: string }) => t.key,
			),
		).toContain("discipline");
		const retryKey = crypto.randomUUID();
		const create = async (competitions: object[]) =>
			(
				await rpc("tools/call", {
					name: "create_unpublished_competitions",
					arguments: { retryKey, competitions },
				})
			).json();
		for (const bad of [
			{ published: true },
			{ manualStatus: "ended" },
			{ authorId: owner },
		]) {
			const rejected = await create([{ title: "Invalid", ...bad }]);
			expect(rejected.result?.isError ?? !!rejected.error).toBe(true);
		}
		const items = [
			{ title: "Regional", hashtags: ["#Example2026"], review: "Check date" },
			{ title: "Final", hashtags: ["Example2026"] },
		];
		const saved = await create(items);
		const links = saved.result.structuredContent.competitions;
		expect(links).toHaveLength(2);
		expect(links[0].missing).toContain("organizer");
		expect(links[0].hasReviewNotes).toBe(true);
		expect(links[1].hasReviewNotes).toBe(false);
		expect((await create(items)).result.structuredContent.competitions).toEqual(
			links,
		);
		for (const entry of links) {
			const url = new URL(entry.editUrl);
			expect(url.origin).toBe(config.publicUrl);
			expect(url.pathname).toMatch(/^\/competition\/[a-f0-9-]{36}\/edit$/);
			expect(url.search).toBe("");
		}
		expect(
			(
				await getSql()`SELECT title FROM competitions WHERE author_id=${owner} AND NOT published`
			)
				.map((c) => c.title)
				.sort(),
		).toEqual(["Final", "Regional"]);
		const grants = await (
			await callOAuth("/oauth/connections", { headers: { cookie } })
		).json();
		expect(
			(
				await callOAuth(`/oauth/connections/${grants[0].id}`, {
					method: "DELETE",
					headers: { cookie, origin: config.publicUrl, "X-Match-User": owner },
				})
			).status,
		).toBe(204);
		expect((await rpc("tools/list")).status).toBe(401);
	},
);
