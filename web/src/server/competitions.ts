import type { ISql } from "postgres";
import { z } from "zod";
import type { CalendarEvent, Competition, CompetitionSummary, Dimension } from "../lib/api";
import { requireUser, userId } from "./auth";
import { hashtagLabel, parseCompetition } from "./competition-input";
import { createCompetitions, replaceCompetition } from "./competition-store";
import { publicSchools } from "./config";
import { getSql, HttpError, readJSON } from "./db";

export { createUnpublishedCompetitions } from "./competition-store";

type DetailRow = Competition & { school: string | null };
const uuid = z.guid();

function checkId(id: string) {
  if (!uuid.safeParse(id).success) throw new HttpError(404, "not_found");
}

export async function tagDimensions(): Promise<Dimension[]> {
  const sql = getSql();
  const rows = await sql<Dimension[]>`
    SELECT d.key, d.name_zh AS "nameZh", d.name_en AS "nameEn",
      json_agg(json_build_object('key', t.key, 'nameZh', t.name_zh, 'nameEn', t.name_en)
               ORDER BY t.position) AS tags
    FROM tag_dimensions d JOIN tags t ON t.dimension = d.key
    GROUP BY d.key ORDER BY d.position`;
  return Array.from(rows);
}

function projection(sql: ISql, viewer: string | null, full: boolean) {
  const summary = sql`
    c.id, coalesce(c.title, '') AS title, coalesce(c.organizer, '') AS organizer, c.timezone,
    c.status, c.manual_status AS "manualStatus", to_json(c.next_transition_at) AS "nextTransitionAt",
    CASE WHEN c.starts_at IS NOT NULL THEN json_build_object('at', c.starts_at) END AS "start",
    CASE WHEN c.ends_at IS NOT NULL THEN json_build_object('at', c.ends_at) END AS "end",
    CASE WHEN c.registration_starts_at IS NOT NULL THEN json_build_object('at', c.registration_starts_at) END AS "registrationStart",
    CASE WHEN c.registration_ends_at IS NOT NULL THEN json_build_object('at', c.registration_ends_at) END AS "registrationEnd",
    c.published, c.ever_published AS "everPublished",
    NOT c.published AS withdrawn, c.moderated_at IS NOT NULL AS moderated,
    ARRAY(SELECT label FROM competition_hashtags WHERE competition_id = c.id ORDER BY position) AS hashtags,
    EXISTS (SELECT FROM competition_follows f
      WHERE f.competition_id = c.id AND f.user_id = ${viewer}) AS followed`;
  if (!full) return summary;
  return sql`${summary}, coalesce(c.summary,'') AS summary, c.notes, c.revision,
    CASE WHEN c.author_id = ${viewer} THEN c.review ELSE '' END AS review,
    coalesce(c.registration_url, '') AS "registrationUrl", to_json(c.created_at) AS "createdAt",
    json_build_object('id', u.id, 'username', u.username, 'displayName', u.display_name) AS author,
    CASE WHEN u.show_school THEN i.school_key END AS school,
    coalesce((SELECT json_agg(json_build_object('url', coalesce(s.url, ''), 'label', s.label) ORDER BY s.position)
       FROM competition_sources s WHERE s.competition_id = c.id), '[]') AS sources,
    '{"discipline":[],"type":[]}'::jsonb || coalesce((SELECT jsonb_object_agg(dimension, keys) FROM
       (SELECT dimension, json_agg(tag ORDER BY tag) AS keys FROM competition_tags
        WHERE competition_id = c.id GROUP BY dimension) groups), '{}') AS tags`;
}

function authorJoin(sql: ISql) {
  return sql`JOIN users u ON u.id = c.author_id JOIN oidc_identities i ON i.user_id = u.id`;
}

function publicCompetition({ school, ...item }: DetailRow): Competition {
  if (!item.review) delete item.review;
  const provider = school && publicSchools().find((s) => s.key === school);
  if (provider) {
    item.author.schoolNameZh = provider.nameZh;
    item.author.schoolNameEn = provider.nameEn;
  }
  return item;
}

export async function getCompetition(
  id: string,
  viewer: string | null,
  sql: ISql = getSql(),
): Promise<Competition> {
  checkId(id);
  const [row] = await sql<DetailRow[]>`
    SELECT ${projection(sql, viewer, true)}
    FROM competition_schedule c ${authorJoin(sql)}
    WHERE c.id = ${id} AND ((c.published AND c.moderated_at IS NULL) OR c.author_id = ${viewer})`;
  if (!row) throw new HttpError(404, "not_found");
  return publicCompetition(row);
}

function selected(query: URLSearchParams, key: string) {
  return query
    .getAll(key)
    .flatMap((value) => value.split(","))
    .filter(Boolean);
}

function visibility(sql: ISql, scope: string, viewer: string | null) {
  if (scope !== "global" && scope !== "personal" && scope !== "authored") {
    throw new HttpError(400, "invalid_scope");
  }
  if (scope !== "global" && !viewer) throw new HttpError(401, "login_required");
  if (scope === "authored") return sql`c.author_id = ${viewer}`;
  const visible = sql`c.published AND c.moderated_at IS NULL`;
  if (scope === "global") return visible;
  return sql`${visible} AND EXISTS (SELECT FROM competition_follows f WHERE f.user_id = ${viewer} AND f.competition_id = c.id)`;
}

function filters(sql: ISql, query: URLSearchParams, viewer: string | null) {
  const scope = query.get("scope") || "global";
  const clauses = [visibility(sql, scope, viewer)];
  const search = query.get("q");
  if (search)
    clauses.push(
      sql`strpos(lower(concat_ws(' ', c.title, c.summary, c.organizer)), lower(${search})) > 0`,
    );
  if (query.has("status")) {
    clauses.push(sql`c.status = ANY(${selected(query, "status")}::text[])`);
  } else if (scope !== "authored") {
    clauses.push(sql`c.status <> 'ended'`);
  }
  if (query.has("published")) {
    const published = query.get("published");
    if (published !== "true" && published !== "false")
      throw new HttpError(400, "invalid_publication");
    clauses.push(sql`c.published = ${published === "true"}`);
  }
  if (query.has("hashtag")) {
    const keys = selected(query, "hashtag").map((label) => hashtagLabel(label).toLowerCase());
    clauses.push(sql`EXISTS (SELECT FROM competition_hashtags h
      WHERE h.competition_id = c.id AND h.key = ANY(${keys}::text[]))`);
  }
  const reserved = new Set(["scope", "page", "status", "q", "view", "published", "hashtag"]);
  const facets = Object.fromEntries(
    Array.from(new Set(query.keys()))
      .filter((key) => !reserved.has(key))
      .map((key) => [key, selected(query, key)]),
  );
  if (Object.keys(facets).length) {
    // Unknown query parameters do not become empty facets on shared links.
    clauses.push(sql`NOT EXISTS (
      SELECT FROM jsonb_each(${sql.json(facets)}) g(dimension, keys)
      JOIN tag_dimensions d ON d.key = g.dimension AND NOT d.derived
      WHERE NOT EXISTS (
        SELECT FROM competition_tags t
        WHERE t.competition_id = c.id AND t.dimension = g.dimension AND g.keys ? t.tag))`);
  }
  return sql` AND `.join(clauses);
}

export async function competitionPage(
  query: URLSearchParams,
  viewer: string | null,
  mode: "full" | "directory" | "dashboard" = "directory",
) {
  const raw = query.get("page") ?? "1";
  const page = Number(raw);
  if (!/^\d+$/.test(raw) || page < 1 || page > 1_000_000) throw new HttpError(400, "invalid_page");
  const sql = getSql();
  const full = mode === "full";
  const dashboard = mode === "dashboard";
  const pageSize = dashboard ? 5 : 20;
  const order = sql`
    c.published, CASE WHEN NOT c.published THEN c.updated_at END DESC,
    CASE c.status WHEN 'ongoing' THEN 0 WHEN 'registration' THEN 1 WHEN 'upcoming' THEN 2 ELSE 3 END,
    CASE c.status WHEN 'ongoing' THEN c.ends_at WHEN 'registration' THEN c.registration_ends_at
                  WHEN 'upcoming' THEN c.next_transition_at END,
    CASE WHEN c.status = 'ended' THEN c.ends_at END DESC, c.id`;
  const where = filters(sql, query, viewer);
  // Keep the exact count and slice on one snapshot. Read detail columns only for the page.
  const [result] = await sql<{ total: number; items: (CompetitionSummary | DetailRow)[] }[]>`
    WITH matched AS (
      SELECT c.id, c.status, c.published, c.updated_at, c.ends_at, c.registration_ends_at, c.next_transition_at
      FROM competition_schedule c WHERE ${where}
    )
    SELECT ${dashboard ? sql`count(*)::int` : sql`(SELECT count(*)::int FROM matched)`} AS total,
           coalesce(json_agg(item), '[]') AS items
    FROM (
      SELECT ${projection(sql, viewer, full)}
      FROM (SELECT id FROM matched c ORDER BY ${order}
            LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}) p
      JOIN competition_schedule c ON c.id = p.id ${full ? authorJoin(sql) : sql``}
      ORDER BY ${order}
    ) item`;
  const items = full
    ? (result.items as DetailRow[]).map(publicCompetition)
    : (result.items as CompetitionSummary[]);
  return { items, page, pageSize, total: result.total };
}

export async function calendarEvents(
  month: string,
  scope: string,
  viewer: string | null,
): Promise<CalendarEvent[]> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month.startsWith("0000"))
    throw new HttpError(400, "invalid_month");
  if (scope === "authored") throw new HttpError(400, "invalid_scope");
  const sql = getSql();
  const visible = visibility(sql, scope, viewer);
  // Shift the month bounds once, leaving all indexed timestamp columns bare.
  const columns = {
    start: sql`c.starts_at`,
    end: sql`c.ends_at`,
    registrationStart: sql`c.registration_starts_at`,
    registrationEnd: sql`c.registration_ends_at`,
  };
  const events = Object.entries(columns).map(([kind, instant]) => {
    return sql`SELECT c.id, c.title, ${kind}::text AS kind, ${instant} AS instant
      FROM competitions c, bounds b
      WHERE ${visible} AND ${instant} >= b.first AND ${instant} < b.after`;
  });
  const rows = await sql<CalendarEvent[]>`
    WITH bounds AS (
      SELECT day AT TIME ZONE 'Asia/Shanghai' AS first, (day + interval '1 month') AT TIME ZONE 'Asia/Shanghai' AS after
      FROM (SELECT ${`${month}-01`}::timestamp AS day) d
    )
    SELECT id AS "competitionId", title, kind, (instant AT TIME ZONE 'Asia/Shanghai')::date::text AS day,
           to_json(instant) AS time
    FROM (${sql` UNION ALL `.join(events)}) events
    ORDER BY instant, title, id, kind DESC`;
  return Array.from(rows);
}

function revisionHeader(request: Request) {
  const value = request.headers.get("if-match");
  if (value === null) return null;
  const revision = /^"([1-9]\d*)"$/.exec(value);
  if (!revision || Number(revision[1]) > 2147483647) throw new HttpError(400, "invalid_revision");
  return Number(revision[1]);
}

async function lockCompetition(tx: ISql, request: Request, id: string, author: string) {
  const revision = revisionHeader(request);
  const [row] = await tx<{ published: boolean; revision: number }[]>`
    SELECT published, revision FROM competitions
    WHERE id = ${id} AND author_id = ${author} FOR UPDATE`;
  if (!row) throw new HttpError(404, "not_found");
  if (revision !== null && revision !== row.revision) throw new HttpError(409, "conflict");
  return row.published;
}

async function save(request: Request, id?: string) {
  const author = await requireUser(request);
  const body = await readJSON(request);
  const key = request.headers.get("idempotency-key");
  if (key !== null && !uuid.safeParse(key).success) throw new HttpError(400, "invalid_key");
  const result = await getSql().begin(async (tx) => {
    if (!id) {
      const input = parseCompetition(body);
      const [created] = await createCompetitions(tx, author, "web", key, [input]);
      return getCompetition(created, author, tx);
    }
    const published = await lockCompetition(tx, request, id, author);
    const input = parseCompetition(
      body && typeof body === "object" && !Array.isArray(body) ? { published, ...body } : body,
    );
    await replaceCompetition(tx, id, input);
    return getCompetition(id, author, tx);
  });
  return Response.json(result, { status: id ? 200 : 201 });
}

async function follow(id: string, user: string, enabled: boolean) {
  const sql = getSql();
  if (!enabled) {
    await sql`DELETE FROM competition_follows WHERE user_id = ${user} AND competition_id = ${id}`;
    return;
  }
  const [row] = await sql`WITH visible AS (
      SELECT id FROM competitions
      WHERE id = ${id} AND published AND moderated_at IS NULL FOR SHARE
    ), inserted AS (
      INSERT INTO competition_follows (user_id, competition_id)
      SELECT ${user}, id FROM visible ON CONFLICT DO NOTHING
    ) SELECT id FROM visible`;
  if (!row) throw new HttpError(404, "not_found");
}

async function publication(request: Request, id: string, published: boolean | null) {
  const author = await requireUser(request);
  await getSql().begin(async (tx) => {
    const wasPublished = await lockCompetition(tx, request, id, author);
    if (published === null) {
      if (wasPublished) throw new HttpError(409, "unpublish_first");
      await tx`DELETE FROM competitions WHERE id = ${id}`;
      return;
    }
    if (wasPublished === published) return;
    // Revalidate the current contents even for the compatibility withdrawal endpoint.
    if (published) parseCompetition({ ...(await getCompetition(id, author, tx)), published });
    await tx`UPDATE competitions
      SET published = ${published}, ever_published = ever_published OR ${published},
          review = '', updated_at = now(), revision = revision + 1
      WHERE id = ${id}`;
  });
  return new Response(null, { status: 204 });
}

async function suggestHashtags(query: string) {
  const prefix = hashtagLabel(query).toLowerCase();
  if (prefix.includes("\0") || [...prefix].length > 40) return [];
  const sql = getSql();
  const matches = await sql<{ label: string }[]>`
    SELECT DISTINCT ON (h.key) h.label
    FROM competition_hashtags h JOIN competitions c ON c.id = h.competition_id
    WHERE c.published AND c.moderated_at IS NULL AND h.key ^@ ${prefix}
    ORDER BY h.key, h.competition_id LIMIT 10`;
  return matches.map((row) => row.label);
}

export async function handleCompetitions(request: Request, path: string): Promise<Response> {
  const { method } = request;
  const query = new URL(request.url).searchParams;
  if (method === "GET") {
    if (path === "/tags") return Response.json(await tagDimensions());
    if (path === "/hashtags") return Response.json(await suggestHashtags(query.get("q") ?? ""));
    if (path === "/calendar") {
      const scope = query.get("scope") || "global";
      const viewer = scope === "personal" ? await requireUser(request, false) : null;
      return Response.json(await calendarEvents(query.get("month") ?? "", scope, viewer));
    }
    if (path === "/competitions") {
      const view = query.get("view");
      const mode = view === "directory" || view === "dashboard" ? view : "full";
      return Response.json(await competitionPage(query, await userId(request), mode));
    }
  }
  if (path === "/competitions" && method === "POST") return save(request);
  const match = /^\/competitions\/([^/]+)(?:\/(follow|withdrawal|publication))?$/.exec(path);
  if (!match) throw new HttpError(404, "not_found");
  const [, id, action] = match;
  checkId(id);
  if (!action) {
    if (method === "GET") return Response.json(await getCompetition(id, await userId(request)));
    if (method === "PUT") return save(request, id);
    if (method === "DELETE") return publication(request, id, null);
  } else if (action === "publication") {
    if (method === "PUT") {
      const result = z.strictObject({ published: z.boolean() }).safeParse(await readJSON(request));
      if (!result.success) throw new HttpError(400, "invalid_publication");
      return publication(request, id, result.data.published);
    }
  } else if (method === "PUT" || method === "DELETE") {
    if (action === "withdrawal") return publication(request, id, method === "DELETE");
    await follow(id, await requireUser(request), method === "PUT");
    return new Response(null, { status: 204 });
  }
  throw new HttpError(404, "not_found");
}
