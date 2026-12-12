import { z } from "zod";
import { getSql, HttpError } from "./db";

export async function moderate(id: string, hidden: boolean) {
  if (!z.guid().safeParse(id).success) throw new Error("Invalid competition UUID");
  const sql = getSql();
  const result = await sql`UPDATE competitions
    SET moderated_at = CASE WHEN ${hidden} THEN coalesce(moderated_at, now()) END,
        updated_at = now()
    WHERE id = ${id}`;
  if (!result.count) throw new HttpError(404, "not_found");
}

if (import.meta.main) {
  const [action, id] = process.argv.slice(2);
  if (process.argv.length !== 4 || (action !== "hide" && action !== "restore")) {
    throw new Error("Usage: bun src/server/moderate.ts hide|restore ID");
  }
  try {
    await moderate(id, action === "hide");
  } finally {
    await getSql().end();
  }
}
