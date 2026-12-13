import { createHash } from "node:crypto";
import type { ISql } from "postgres";
import { z } from "zod";
import { type CompetitionValues, mcpCompetitionInput } from "./competition-input";
import { getSql, HttpError } from "./db";

function fields(input: CompetitionValues) {
  return {
    title: input.title || null,
    summary: input.summary || null,
    organizer: input.organizer || null,
    notes: input.notes,
    registration_url: input.registrationUrl || null,
    timezone: input.timezone,
    starts_at: input.start?.at ?? null,
    ends_at: input.end?.at ?? null,
    registration_starts_at: input.registrationStart?.at ?? null,
    registration_ends_at: input.registrationEnd?.at ?? null,
    published: input.published,
    manual_status: input.manualStatus,
  };
}

async function associations(tx: ISql, ids: string[], inputs: CompetitionValues[]) {
  // One insert per relation for an entire batch, preserving each entry's display order.
  const sources = inputs.flatMap((input, i) =>
    input.sources.map(({ url, label }, position) => ({
      competition_id: ids[i],
      position,
      url: url || null,
      label,
    })),
  );
  if (sources.length) await tx`INSERT INTO competition_sources ${tx(sources)}`;
  const hashtags = inputs.flatMap((input, i) =>
    input.hashtags.map((label, position) => ({
      competition_id: ids[i],
      position,
      label,
      key: label.toLowerCase(),
    })),
  );
  if (hashtags.length) await tx`INSERT INTO competition_hashtags ${tx(hashtags)}`;
  const tags = inputs.flatMap((input, i) =>
    Object.entries(input.tags).flatMap(([dimension, keys]) =>
      keys.map((tag) => ({ id: ids[i], dimension, tag })),
    ),
  );
  if (!tags.length) return;
  const inserted = await tx`
    INSERT INTO competition_tags (competition_id, dimension, tag)
    SELECT g.id, g.dimension, g.tag
    FROM jsonb_to_recordset(${tx.json(tags)}) AS g(id uuid, dimension text, tag text)
    JOIN tag_dimensions d ON d.key = g.dimension AND NOT d.derived
    JOIN tags t ON t.dimension = g.dimension AND t.key = g.tag`;
  if (inserted.count !== tags.length) throw new HttpError(400, "invalid_tags");
}

export async function replaceCompetition(tx: ISql, id: string, input: CompetitionValues) {
  // The caller holds an owner-checked row lock through this whole replacement.
  await tx`UPDATE competitions SET ${tx(fields(input))},
    review = coalesce(${input.review ?? null}, review), ever_published = ever_published OR ${input.published},
    updated_at = now(), revision = revision + 1 WHERE id = ${id}`;
  await tx`DELETE FROM competition_sources WHERE competition_id = ${id}`;
  await tx`DELETE FROM competition_tags WHERE competition_id = ${id}`;
  await tx`DELETE FROM competition_hashtags WHERE competition_id = ${id}`;
  await associations(tx, [id], [input]);
}

export async function createCompetitions(
  tx: ISql,
  author: string,
  channel: "web" | "mcp",
  key: string | null,
  inputs: CompetitionValues[],
) {
  const ids = inputs.map(() => Bun.randomUUIDv7());
  if (key) {
    const hash = createHash("sha256").update(JSON.stringify(inputs)).digest();
    // The unique insert serializes simultaneous retries, including multi-entry imports.
    const inserted = await tx`
      INSERT INTO competition_receipts (author_id, channel, retry_key, payload_hash, competition_ids)
      VALUES (${author}, ${channel}, ${key}, ${hash}, ${ids}::uuid[])
      ON CONFLICT DO NOTHING`;
    if (!inserted.count) {
      const [receipt] = await tx<{ ids: string[] }[]>`
        SELECT competition_ids AS ids FROM competition_receipts r
        WHERE author_id = ${author} AND channel = ${channel} AND retry_key = ${key}
          AND payload_hash = ${hash}
          AND cardinality(competition_ids) =
            (SELECT count(*) FROM competitions c WHERE c.author_id = r.author_id AND c.id = ANY(r.competition_ids))`;
      if (!receipt) throw new HttpError(409, "conflict");
      return receipt.ids;
    }
  }
  const rows = inputs.map((input, i) => ({
    id: ids[i],
    author_id: author,
    ...fields(input),
    ever_published: input.published,
    review: input.review ?? "",
  }));
  await tx`INSERT INTO competitions ${tx(rows)}`;
  await associations(tx, ids, inputs);
  return ids;
}

const batch = z.array(mcpCompetitionInput).min(1).max(10);

export async function createUnpublishedCompetitions(
  author: string,
  key: string,
  items: unknown[],
): Promise<string[]> {
  if (!z.guid().safeParse(key).success) throw new HttpError(400, "invalid_key");
  const parsed = batch.safeParse(items);
  if (!parsed.success) throw new HttpError(400, "invalid_competition");
  const inputs = parsed.data.map((item) => ({ ...item, published: false, manualStatus: null }));
  return getSql().begin((tx) => createCompetitions(tx, author, "mcp", key, inputs));
}
