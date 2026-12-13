import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import type {
	CalendarEvent,
	Competition,
	CompetitionInput,
	CompetitionPage,
} from "../../web/src/lib/api";
import { handleApi } from "../../web/src/server/api";
import { createSession, identify } from "../../web/src/server/auth";
import { createUnpublishedCompetitions } from "../../web/src/server/competitions";
import { getConfig } from "../../web/src/server/config";
import { getSql, openSql } from "../../web/src/server/db";
import { migrate } from "../../web/src/server/migrate";
import { moderate } from "../../web/src/server/moderate";

const integration = test.skipIf(
	!process.env.MATCH_TEST_DATABASE_URL || !process.env.MATCH_TEST_REDIS_URL,
);

async function member() {
	const id = await identify(
		getConfig().schools[0],
		randomUUID(),
		"Verified Identity",
	);
	const cookie = await createSession(id, "competitions");
	const username = `user_${randomUUID().slice(0, 8)}`;
	await getSql()`UPDATE users SET username=${username},display_name='Alias' WHERE id=${id}`;
	return { id, cookie, username };
}

function entry() {
	return {
		title: `Invitation ${randomUUID()}`,
		summary: "Student contest",
		organizer: "Math society",
		notes: "## Read carefully\r\n\r\n![](https://example.test/info.png)\r\n",
		timezone: "America/New_York",
		start: { at: "2098-04-30T15:59:59.123456Z" },
		end: { at: "2098-04-30T16:00:00Z" },
		sources: [
			{ url: "https://example.test/rules", label: "Rules" },
			{ url: "https://example.test/info", label: "FAQ" },
		],
		tags: { discipline: ["math", "physics"], type: ["research"] },
	} satisfies CompetitionInput;
}

async function call<T = Competition>(
	path: string,
	cookie = "",
	method = "GET",
	body?: unknown,
	status = 200,
	headers: Record<string, string> = {},
) {
	const response = await handleApi(
		new Request(`https://app.test/api/v1/competitions${path}`, {
			method,
			headers: { cookie, "content-type": "application/json", ...headers },
			body: body === undefined ? undefined : JSON.stringify(body),
		}),
	);
	const data = response.status === 204 ? null : await response.json();
	expect(
		response.status,
		`${method} ${path} returned ${JSON.stringify(data)}`,
	).toBe(status);
	return data as T;
}

integration(
	"retrying a creation is atomic and a stale edit cannot overwrite a new revision",
	async () => {
		const owner = await member();
		const reader = await member();
		const input = entry();
		const headers = {
			"Idempotency-Key": randomUUID(),
			"X-Match-User": owner.id,
		};
		await call("", reader.cookie, "POST", input, 409, headers);
		const publish = () => call("", owner.cookie, "POST", input, 201, headers);
		const [first, next] = await Promise.all([publish(), publish()]);
		expect(first).toEqual(next);
		expect(first.notes).toBe(input.notes ?? "");
		expect(first.start?.at).toContain(".123456");
		expect(first.sources).toEqual(input.sources);
		expect(first.tags).toEqual(input.tags);
		await call(
			"",
			owner.cookie,
			"POST",
			{ ...input, title: "Other title" },
			409,
			headers,
		);
		const path = `/${first.id}`;
		await call(path, reader.cookie, "PUT", input, 404);
		const edit = { "If-Match": `"${first.revision}"` };
		await call(
			path,
			owner.cookie,
			"PUT",
			{
				...input,
				title: "Invalid edit",
				tags: { ...input.tags, type: ["unknown"] },
			},
			400,
			edit,
		);
		expect(await call(path)).toEqual(first);
		const updated = await call(
			path,
			owner.cookie,
			"PUT",
			{ ...input, title: "New revision" },
			200,
			edit,
		);
		expect(updated.revision).toBe(first.revision + 1);
		await call(path, owner.cookie, "PUT", input, 409, edit);
		expect(await call(path)).toEqual(updated);
	},
);

integration(
	"directory respects explicit empty facets and public school consent",
	async () => {
		const { cookie, id, username } = await member();
		const input = entry();
		const item = await call("", cookie, "POST", input, 201);
		expect(item.author).toEqual({ id, username, displayName: "Alias" });
		const query = `?q=${encodeURIComponent(input.title)}`;
		const list = (params: string) => call<CompetitionPage>(query + params);
		const page = await list(
			"&discipline=cs,math&type=research&utm_source=link",
		);
		expect(page.items).toEqual([item]);
		for (const filter of [
			"&discipline=",
			"&status=",
			"&discipline=math&type=academic",
			"&status=ended",
		]) {
			expect((await list(filter)).total).toBe(0);
		}
		expect(await list("&page=2")).toMatchObject({ items: [], total: 1 });
		const [summary] = (await list("&view=directory")).items;
		expect(summary.id).toBe(item.id);
		expect(summary).not.toHaveProperty("notes");
		expect(summary).not.toHaveProperty("author");
		await getSql()`UPDATE users SET show_school=true WHERE id=${id}`;
		const detail = await call(`/${item.id}`);
		expect(detail.author.schoolNameEn).toBe(getConfig().schools[0].nameEn);
		expect(JSON.stringify(detail)).not.toContain("Verified Identity");
		await call("?scope=personal", "", "GET", undefined, 401);
	},
);

integration(
	"follows cross Shanghai month boundaries and both hiding decisions apply independently",
	async () => {
		const owner = await member();
		const reader = await member();
		const item = await call("", owner.cookie, "POST", entry(), 201);
		const path = `/${item.id}`;
		const calendar = async (month: string) => {
			const response = await handleApi(
				new Request(
					`https://app.test/api/v1/calendar?scope=personal&month=2098-${month}`,
					{
						headers: { cookie: reader.cookie },
					},
				),
			);
			expect(response.status).toBe(200);
			return (await response.json()) as CalendarEvent[];
		};
		const toggle = (
			action: "follow" | "withdrawal",
			on: boolean,
			cookie: string,
			status = 204,
		) =>
			call(
				`${path}/${action}`,
				cookie,
				on ? "PUT" : "DELETE",
				undefined,
				status,
			);
		await toggle("withdrawal", true, reader.cookie, 404);
		for (let i = 0; i < 2; i++) await toggle("follow", true, reader.cookie);
		expect(await calendar("04")).toMatchObject([
			{ kind: "start", day: "2098-04-30", competitionId: item.id },
		]);
		expect(await calendar("05")).toMatchObject([
			{ kind: "end", day: "2098-05-01", competitionId: item.id },
		]);
		expect(
			(
				await call<CompetitionPage>(
					"?view=dashboard&scope=personal",
					reader.cookie,
				)
			).items[0].followed,
		).toBe(true);
		await moderate(item.id, true);
		await toggle("withdrawal", true, owner.cookie);
		expect(await call(path, owner.cookie)).toMatchObject({
			withdrawn: true,
			moderated: true,
		});
		await toggle("withdrawal", false, owner.cookie);
		await call(path, reader.cookie, "GET", undefined, 404);
		expect(await calendar("04")).toEqual([]);
		await toggle("follow", true, reader.cookie, 404);
		await toggle("withdrawal", true, owner.cookie);
		await moderate(item.id, false);
		await call(path, "", "GET", undefined, 404);
		await toggle("withdrawal", false, owner.cookie);
		expect((await calendar("04")).length).toBe(1);
		for (let i = 0; i < 2; i++) await toggle("follow", false, reader.cookie);
		expect(await calendar("04")).toEqual([]);
	},
);

integration(
	"partial entries stay private until a validated publish, and deleting an unpublished entry removes its follows",
	async () => {
		const author = await member();
		const reader = await member();
		const input = entry();
		const label = `Cup${randomUUID().slice(0, 8)}`;
		const prefix = label.toLowerCase();
		const query = `?hashtag=%23${prefix}`;
		const suggestions = async () => {
			const result = await handleApi(
				new Request(`https://app.test/api/v1/hashtags?q=${prefix}`),
			);
			expect(result.status).toBe(200);
			return result.json();
		};
		const item = await call(
			"",
			author.cookie,
			"POST",
			{ published: false, hashtags: [`#${label}`] },
			201,
		);
		const path = `/${item.id}`;
		expect(item).toMatchObject({
			published: false,
			everPublished: false,
			status: null,
			title: "",
			sources: [],
			tags: { type: [], discipline: [] },
		});
		await call(path, reader.cookie, "GET", undefined, 404);
		await call(`${path}/follow`, reader.cookie, "PUT", undefined, 404);
		await call(`${path}/withdrawal`, author.cookie, "DELETE", undefined, 400);
		await call(
			`${path}/publication`,
			author.cookie,
			"PUT",
			{ published: true },
			400,
		);
		await call(path, reader.cookie, "DELETE", undefined, 404);
		expect(await suggestions()).toEqual([]);
		expect((await call<CompetitionPage>(query)).items).toEqual([]);
		expect(
			(
				await call<CompetitionPage>(
					`${query}&scope=authored&published=false`,
					author.cookie,
				)
			).items,
		).toEqual([item]);

		const updated = await call(path, author.cookie, "PUT", {
			...input,
			hashtags: [label],
			sources: [{ label: "Club notice" }],
			start: null,
			end: null,
			manualStatus: "upcoming",
		});
		expect(updated.published).toBe(false);
		const publication = `${path}/publication`;
		await call(publication, author.cookie, "PUT", { published: true }, 409, {
			"If-Match": `"${item.revision}"`,
		});
		await call(publication, author.cookie, "PUT", { published: true }, 204, {
			"If-Match": `"${updated.revision}"`,
		});
		await call(path, author.cookie, "DELETE", undefined, 409);
		const detail = await call(path);
		expect(detail).toMatchObject({
			id: item.id,
			everPublished: true,
			status: "upcoming",
			hashtags: [label],
			sources: [{ label: "Club notice", url: "" }],
		});
		expect(await suggestions()).toEqual([label]);
		expect(
			(await call<CompetitionPage>(`${query}&discipline=math`)).items,
		).toEqual([detail]);
		await call(`${path}/follow`, reader.cookie, "PUT", undefined, 204);
		await call(publication, author.cookie, "PUT", { published: false }, 204);
		expect(await suggestions()).toEqual([]);
		await call(path, author.cookie, "DELETE", undefined, 409, {
			"If-Match": `"${detail.revision}"`,
		});
		await call(path, author.cookie, "DELETE", undefined, 204);
		await call(path, author.cookie, "GET", undefined, 404);
		expect(
			(
				await getSql()`SELECT FROM competition_follows WHERE competition_id = ${item.id}`
			).count,
		).toBe(0);
	},
);

integration(
	"related imports are atomic, retry-safe and independently publishable",
	async () => {
		const owner = await member();
		const key = randomUUID();
		const hashtags = [`Cup${randomUUID().slice(0, 8)}`];
		const first = { title: "Qualifier", hashtags, review: "Confirm organizer" };
		const second = { title: "Semifinal", hashtags };
		const final = { title: "Final", hashtags };
		const submit = (item: unknown) =>
			createUnpublishedCompetitions(owner.id, key, [first, item, final]);
		await expect(
			submit({ ...second, tags: { type: ["unknown"] } }),
		).rejects.toThrow("invalid_tags");
		expect(
			(await call<CompetitionPage>("?scope=authored", owner.cookie)).total,
		).toBe(0);
		const [ids, retry] = await Promise.all([submit(second), submit(second)]);
		expect(ids).toEqual(retry);
		expect(ids).toHaveLength(3);
		await expect(submit(first)).rejects.toThrow("conflict");
		const [a, b, c] = ids.map((id) => `/${id}`);
		expect(await call(a, owner.cookie)).toMatchObject({
			...first,
			published: false,
		});
		const saved = await call(a, owner.cookie, "PUT", { ...entry(), hashtags });
		expect(saved.review).toBe(first.review);
		await call(
			`${a}/publication`,
			owner.cookie,
			"PUT",
			{ published: true },
			204,
		);
		expect(await call(a)).not.toHaveProperty("review");
		await call(b, owner.cookie, "DELETE", undefined, 204);
		await expect(submit(second)).rejects.toThrow("conflict");
		await call(b, owner.cookie, "GET", undefined, 404);
		await call(c, "", "GET", undefined, 404);
		expect((await call(c, owner.cookie)).title).toBe(final.title);
		const visible = await call<CompetitionPage>(`?hashtag=${hashtags[0]}`);
		expect(visible.items.map((item) => item.id)).toEqual([ids[0]]);
		expect(
			(await call<CompetitionPage>("?scope=authored", owner.cookie)).total,
		).toBe(2);
	},
);

integration(
	"dashboard limits each scope to the first five entries in directory order",
	async () => {
		const { id, cookie } = await member();
		await getSql()`WITH events AS (
      INSERT INTO competitions (author_id,title,summary,organizer,timezone,starts_at,ends_at)
      SELECT ${id}, 'Contest ' || i, 'Series', 'Club', 'UTC',
             now() + (i - 4) * interval '1 day', now() + (i + 2) * interval '1 day'
      FROM generate_series(1, 9) i RETURNING id
    ) INSERT INTO competition_follows (user_id,competition_id) SELECT ${id}, id FROM events`;
		const dashboard = await call<CompetitionPage>(
			"?view=dashboard&scope=personal",
			cookie,
		);
		const directory = await call<CompetitionPage>(
			"?view=directory&scope=personal",
			cookie,
		);
		expect(directory.total).toBe(9);
		expect(dashboard.total).toBe(5);
		expect(dashboard.items).toEqual(directory.items.slice(0, 5));
	},
);

integration(
	"upgrading prior date bounds retains the 23-hour DST day and concurrent migration runs agree",
	async () => {
		const schema = `upgrade_${randomUUID().replaceAll("-", "")}`;
		const sql = getSql();
		await sql`CREATE SCHEMA ${sql(schema)}`;
		const original = getConfig().databaseUrl;
		const url = `${original}${original.includes("?") ? "&" : "?"}search_path=${schema}`;
		const db = openSql(url);
		try {
			expect((await db`SELECT current_schema() AS name`)[0].name).toBe(schema);
			await db
				.file(
					new URL("../../web/migrations/00001_initial.sql", import.meta.url),
				)
				.simple();
			await db`CREATE TABLE goose_db_version (version_id bigint, is_applied boolean)`;
			await db`INSERT INTO goose_db_version VALUES (1,true)`;
			const [{ id }] = await db`INSERT INTO users DEFAULT VALUES RETURNING id`;
			await db`INSERT INTO competitions(author_id,title,summary,organizer,timezone,start_date,end_date)
      VALUES (${id},'DST','Spring','University','America/New_York','2024-03-10','2024-03-10')`;
			await db`UPDATE competitions SET withdrawn_at = now()`;
			await Promise.all([migrate(url), migrate(url)]);
			const [row] =
				await db`SELECT starts_at,ends_at, published, ever_published FROM competitions`;
			expect(row).toMatchObject({ published: false, ever_published: true });
			expect(row.starts_at.toISOString()).toBe("2024-03-10T05:00:00.000Z");
			expect(row.ends_at.toISOString()).toBe("2024-03-11T04:00:00.000Z");
			await db.begin(async (tx) => {
				await tx`UPDATE competitions SET starts_at=now()+interval '1 day',ends_at=now()+interval '2 days',
				registration_starts_at=now(),registration_ends_at=now()+interval '1 hour'`;
				expect(
					(
						await tx`SELECT status, next_transition_at = registration_ends_at AS closes FROM competition_schedule`
					)[0],
				).toMatchObject({ status: "registration", closes: true });
				await tx`UPDATE competitions SET registration_starts_at=NULL, registration_ends_at=now(),manual_status='registration',starts_at=NULL,ends_at=NULL`;
				expect(
					(await tx`SELECT status FROM competition_schedule`)[0].status,
				).toBe("upcoming");
				await tx`UPDATE competitions SET starts_at=now(),ends_at=now()+interval '1 hour'`;
				expect(
					(await tx`SELECT status FROM competition_schedule`)[0].status,
				).toBe("ongoing");
				await tx`UPDATE competitions SET starts_at=now()-interval '1 hour',ends_at=now()`;
				expect(
					(await tx`SELECT status FROM competition_schedule`)[0].status,
				).toBe("ended");
			});
		} finally {
			await db.end();
			await sql.begin(async (tx) => {
				await tx`SET LOCAL client_min_messages = warning`;
				await tx`DROP SCHEMA ${sql(schema)} CASCADE`;
			});
		}
	},
);
