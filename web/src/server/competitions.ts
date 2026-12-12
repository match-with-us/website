import { createHash } from "node:crypto";
import type { ISql } from "postgres";
import { z } from "zod";
import type { CalendarEvent, Competition, CompetitionSummary, Dimension } from "../lib/api";
import { requireUser, userId } from "./auth";
import { parseCompetition } from "./competition-input";
import { publicSchools } from "./config";
import { getSql, HttpError, readJSON } from "./db";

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
    c.id, c.title, c.organizer, c.timezone, c.status,
    json_build_object('at', c.starts_at) AS "start", json_build_object('at', c.ends_at) AS "end",
    c.withdrawn_at IS NOT NULL AS withdrawn, c.moderated_at IS NOT NULL AS moderated,
    EXISTS (SELECT FROM competition_follows f
      WHERE f.competition_id = c.id AND f.user_id = ${viewer}) AS followed`;
  if (!full) return summary;
  return sql`${summary}, c.summary, c.notes, c.revision,
    coalesce(c.registration_url, '') AS "registrationUrl", to_json(c.created_at) AS "createdAt",
    json_build_object('id', u.id, 'username', u.username, 'displayName', u.display_name) AS author,
    CASE WHEN u.show_school THEN i.school_key END AS school,
    (SELECT json_agg(json_build_object('url', s.url, 'label', s.label) ORDER BY s.position)
       FROM competition_sources s WHERE s.competition_id = c.id) AS sources,
    (SELECT json_object_agg(dimension, keys) FROM
       (SELECT dimension, json_agg(tag ORDER BY tag) AS keys FROM competition_tags
        WHERE competition_id = c.id GROUP BY dimension) groups) AS tags`;
}

function authorJoin(sql: ISql) {
  return sql`JOIN users u ON u.id = c.author_id JOIN oidc_identities i ON i.user_id = u.id`;
}

function publicCompetition({ school, ...item }: DetailRow): Competition {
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
    WHERE c.id = ${id} AND ((c.withdrawn_at IS NULL AND c.moderated_at IS NULL) OR c.author_id = ${viewer})`;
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
  const visible = sql`c.withdrawn_at IS NULL AND c.moderated_at IS NULL`;
  if (scope === "global") return visible;
  return sql`${visible} AND EXISTS (SELECT FROM competition_follows f WHERE f.user_id = ${viewer} AND f.competition_id = c.id)`;
}

function filters(sql: ISql, query: URLSearchParams, viewer: string | null) {
  const scope = query.get("scope") || "global";
  const clauses = [visibility(sql, scope, viewer)];
  const search = query.get("q");
  if (search)
    clauses.push(
      sql`strpos(lower(c.title || ' ' || c.summary || ' ' || c.organizer), lower(${search})) > 0`,
    );
  if (query.has("status")) {
    clauses.push(sql`c.status = ANY(${selected(query, "status")}::text[])`);
  } else if (scope !== "authored") {
    clauses.push(sql`c.ends_at > now()`);
  }
  const reserved = new Set(["scope", "page", "status", "q", "view"]);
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
    CASE c.status WHEN 'ongoing' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END,
    CASE c.status WHEN 'ongoing' THEN c.ends_at WHEN 'upcoming' THEN c.starts_at END,
    CASE WHEN c.status = 'ended' THEN c.ends_at END DESC, c.id`;
  const where = filters(sql, query, viewer);
  if (dashboard && page === 1 && !query.has("status") && query.get("scope") !== "authored") {
    // The default agenda needs just the first few rows from each schedule index.
    const rows = await sql<CompetitionSummary[]>`
      SELECT ${projection(sql, viewer, false)}
      FROM (
        (SELECT c.id FROM competitions c WHERE ${where} AND c.starts_at <= now()
         ORDER BY c.ends_at, c.id LIMIT ${pageSize})
        UNION ALL
        (SELECT c.id FROM competitions c WHERE ${where} AND c.starts_at > now()
         ORDER BY c.starts_at, c.id LIMIT ${pageSize})
      ) shortlist JOIN competition_schedule c ON c.id = shortlist.id
      ORDER BY ${order} LIMIT ${pageSize}`;
    return { items: Array.from(rows), page, pageSize, total: rows.length };
  }
  // Keep the exact count and slice on one snapshot. Read detail columns only for the page.
  const [result] = await sql<{ total: number; items: (CompetitionSummary | DetailRow)[] }[]>`
    WITH matched AS (
      SELECT c.id, c.status, c.starts_at, c.ends_at FROM competition_schedule c WHERE ${where}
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
  // Shift the two month bounds once, leaving both indexed timestamp columns bare.
  function endpoints(kind: "start" | "end") {
    const instant = kind === "start" ? sql`c.starts_at` : sql`c.ends_at`;
    return sql`SELECT c.id, c.title, ${kind}::text AS kind, ${instant} AS instant
      FROM competitions c, bounds b
      WHERE ${visible} AND ${instant} >= b.first AND ${instant} < b.after`;
  }
  const rows = await sql<CalendarEvent[]>`
    WITH bounds AS (
      SELECT day AT TIME ZONE 'Asia/Shanghai' AS first, (day + interval '1 month') AT TIME ZONE 'Asia/Shanghai' AS after
      FROM (SELECT ${`${month}-01`}::timestamp AS day) d
    )
    SELECT id AS "competitionId", title, kind, (instant AT TIME ZONE 'Asia/Shanghai')::date::text AS day,
           to_json(instant) AS time
    FROM (${endpoints("start")} UNION ALL ${endpoints("end")}) events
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

async function save(request: Request, id?: string) {
  const author = await requireUser(request);
  const input = parseCompetition(await readJSON(request));
  const key = request.headers.get("idempotency-key");
  if (key !== null && !uuid.safeParse(key).success) throw new HttpError(400, "invalid_key");
  const fields = {
    title: input.title,
    summary: input.summary,
    organizer: input.organizer,
    notes: input.notes,
    registration_url: input.registrationUrl || null,
    timezone: input.timezone,
    starts_at: input.start.at,
    ends_at: input.end.at,
  };
  const result = await getSql().begin(async (tx) => {
    let target: string;
    if (id) {
      const revision = revisionHeader(request);
      const updated = await tx`
        UPDATE competitions SET ${tx(fields)}, updated_at = now(), revision = revision + 1
        WHERE id = ${id} AND author_id = ${author} ${revision ? tx`AND revision = ${revision}` : tx``}`;
      if (!updated.count) {
        const [row] =
          await tx`SELECT id FROM competitions WHERE id = ${id} AND author_id = ${author}`;
        if (row) throw new HttpError(409, "conflict");
        throw new HttpError(404, "not_found");
      }
      target = id;
      await tx`DELETE FROM competition_sources WHERE competition_id = ${id}`;
      await tx`DELETE FROM competition_tags WHERE competition_id = ${id}`;
    } else {
      const hash = key && createHash("sha256").update(JSON.stringify(input)).digest();
      const [row] = await tx<{ id: string }[]>`
        INSERT INTO competitions ${tx({ ...fields, author_id: author, creation_key: key, creation_hash: hash })}
        ON CONFLICT (author_id, creation_key) WHERE creation_key IS NOT NULL DO NOTHING RETURNING id`;
      if (!row) {
        const [previous] = await tx<{ id: string }[]>`
          SELECT id FROM competitions WHERE author_id = ${author} AND creation_key = ${key} AND creation_hash = ${hash}`;
        if (!previous) throw new HttpError(409, "conflict");
        return getCompetition(previous.id, author, tx);
      }
      target = row.id;
    }

    const sources = input.sources.map((source, position) => ({
      competition_id: target,
      position,
      ...source,
    }));
    await tx`INSERT INTO competition_sources ${tx(sources)}`;
    const inserted = await tx`
      INSERT INTO competition_tags (competition_id, dimension, tag)
      SELECT ${target}, d.key, value
      FROM jsonb_each(${tx.json(input.tags)}) g(dimension, keys)
      JOIN tag_dimensions d ON d.key = g.dimension AND NOT d.derived
      CROSS JOIN LATERAL jsonb_array_elements_text(g.keys)`;
    const expected = Object.values(input.tags).reduce((count, keys) => count + keys.length, 0);
    if (inserted.count !== expected) throw new HttpError(400, "invalid_tags");
    return getCompetition(target, author, tx);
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
      WHERE id = ${id} AND withdrawn_at IS NULL AND moderated_at IS NULL FOR SHARE
    ), inserted AS (
      INSERT INTO competition_follows (user_id, competition_id)
      SELECT ${user}, id FROM visible ON CONFLICT DO NOTHING
    ) SELECT id FROM visible`;
  if (!row) throw new HttpError(404, "not_found");
}

async function withdraw(id: string, author: string, hidden: boolean) {
  const sql = getSql();
  const updated = await sql`UPDATE competitions
    SET withdrawn_at = CASE WHEN ${hidden} THEN coalesce(withdrawn_at, now()) END,
        updated_at = now()
    WHERE id = ${id} AND author_id = ${author}`;
  if (!updated.count) throw new HttpError(404, "not_found");
}

export async function handleCompetitions(request: Request, path: string): Promise<Response> {
  const { method } = request;
  const query = new URL(request.url).searchParams;
  if (method === "GET") {
    if (path === "/tags") return Response.json(await tagDimensions());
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
  const match = /^\/competitions\/([^/]+)(?:\/(follow|withdrawal))?$/.exec(path);
  if (!match) throw new HttpError(404, "not_found");
  const [, id, action] = match;
  checkId(id);
  if (!action) {
    if (method === "GET") return Response.json(await getCompetition(id, await userId(request)));
    if (method === "PUT") return save(request, id);
  } else if (method === "PUT" || method === "DELETE") {
    const mutate = action === "follow" ? follow : withdraw;
    await mutate(id, await requireUser(request), method === "PUT");
    return new Response(null, { status: 204 });
  }
  throw new HttpError(404, "not_found");
}
