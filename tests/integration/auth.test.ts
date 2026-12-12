import { expect, test } from "bun:test";
import { createHash, randomUUID } from "node:crypto";
import type { Session } from "../../web/src/lib/api";
import { handleApi } from "../../web/src/server/api";
import { createSession, identify, profile } from "../../web/src/server/auth";
import { getConfig } from "../../web/src/server/config";
import { getRedis } from "../../web/src/server/db";

const integration = test.skipIf(
	!process.env.MATCH_TEST_DATABASE_URL || !process.env.MATCH_TEST_REDIS_URL,
);
const digest = (value: string) =>
	createHash("sha256").update(value).digest("hex");

function api(path: string, cookie = "", init?: RequestInit) {
	const request = new Request(`https://app.test/api/v1${path}`, init);
	if (cookie) request.headers.set("cookie", cookie);
	return handleApi(request);
}

integration(
	"issuer and subject identify one account across simultaneous callbacks without exposing private names",
	async () => {
		const school = getConfig().schools[0];
		const subject = randomUUID();
		const ids = await Promise.all(
			Array.from({ length: 8 }, () =>
				identify(school, subject, "Verified Name"),
			),
		);
		expect(new Set(ids).size).toBe(1);
		const id = ids[0];
		const other = await identify(
			{ ...school, issuer: "https://other.invalid" },
			subject,
			"",
		);
		expect(other).not.toBe(id);
		await identify(school, subject, "");
		expect((await profile(id)).realName).toBe("Verified Name");

		const cookie = await createSession(id, "profile");
		const body = JSON.stringify({
			username: `user_${subject.slice(0, 8)}`,
			displayName: " Alias ",
		});
		const headers = { "Content-Type": "application/json" };
		const patch = { method: "PATCH", headers, body };
		expect(
			(
				await api("/me", cookie, {
					...patch,
					headers: { ...headers, origin: "https://foreign.test" },
				})
			).status,
		).toBe(403);
		expect(
			(
				await api("/me", cookie, {
					...patch,
					headers: { ...headers, "X-Match-User": other },
				})
			).status,
		).toBe(409);
		expect((await api("/me", cookie, patch)).status).toBe(200);
		expect(
			(await api("/me", await createSession(other, "other"), patch)).status,
		).toBe(409);

		const viewer = {
			id,
			username: `user_${subject.slice(0, 8)}`,
			displayName: "Alias",
			complete: true,
		};
		expect(await (await api("/viewer", cookie)).json()).toEqual({
			user: viewer,
		});
		expect(await (await api("/me/profile", cookie)).json()).toEqual({
			user: { ...viewer, showSchool: false },
		});
		expect(await (await api("/me?view=profile", cookie, patch)).json()).toEqual(
			{
				user: { ...viewer, showSchool: false },
			},
		);
		expect(await (await api("/me", cookie)).json()).toMatchObject({
			user: { realName: "Verified Name" },
		});
	},
);

integration(
	"an existing session still logs out after index loss and a foreign index entry grants no access",
	async () => {
		const redis = getRedis();
		const id = randomUUID();
		const other = randomUUID();
		const raw = randomUUID();
		const cookie = `mwu_session=${raw}`;
		const key = digest(raw);
		const index = `mwu:sessions:${id}`;
		const foreign = await createSession(other, "private");
		const foreignKey = digest(foreign.split("=")[1]);
		const device = await createSession(id, "other device");
		const second = digest(device.split("=")[1]);
		await redis.set(
			`mwu:session:${key}`,
			JSON.stringify({
				userId: id,
				userAgent: "existing device",
				createdAt: "2026-12-12T00:00:00.123456789Z",
			}),
			"EX",
			600,
		);
		await redis.zadd(index, Date.now(), foreignKey);

		const sessions: Session[] = await (
			await api("/me/sessions", cookie)
		).json();
		expect(sessions.map((s) => s.id).sort()).toEqual([key, second].sort());
		expect(sessions.find((s) => s.current)?.id).toBe(key);
		const remove = (device: string) =>
			api(`/me/sessions/${device}`, cookie, { method: "DELETE" });
		expect((await remove(foreignKey)).status).toBe(204);
		expect((await api("/me/sessions", foreign)).status).toBe(200);

		await redis.del(index);
		expect((await remove(second)).status).toBe(204);
		expect((await api("/me/sessions", device)).status).toBe(401);
		for (let i = 0; i < 2; i++) {
			const logout = await api("/auth/logout", cookie, { method: "POST" });
			expect(logout.status).toBe(204);
			expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");
		}
		expect(await (await api("/me", cookie)).json()).toEqual({ user: null });
	},
);

integration(
	"only the browser proof consumes a pending login and recovers its trusted return path once",
	async () => {
		const { key } = getConfig().schools[0];
		const proof = randomUUID();
		const state = digest(proof);
		const transaction = {
			School: key,
			Verifier: randomUUID(),
			Nonce: randomUUID(),
			ReturnTo: "/competition?scope=personal",
		};
		await getRedis().set(
			`mwu:login:${digest(state)}`,
			JSON.stringify(transaction),
			"EX",
			600,
		);
		const path = `/auth/callback/${key}?state=${state}&error=access_denied&returnTo=/wrong`;
		const browser = { headers: { Accept: "text/html" } };
		const pair = `mwu_login_${state}=`;
		const unbound = await api(path);
		expect(unbound.status).toBe(400);
		expect(await unbound.json()).toEqual({ error: "invalid_login_state" });
		const mismatch = await api(path, `${pair}wrong`, browser);
		expect(mismatch.headers.get("location")).toBe(
			"/login?error=invalid_login_state",
		);
		const first = await api(path, pair + proof, browser);
		expect(first.headers.get("location")).toBe(
			"/login?returnTo=%2Fcompetition%3Fscope%3Dpersonal",
		);
		const replay = await api(path, pair + proof, browser);
		expect(replay.headers.get("location")).toBe("/login");
	},
);
