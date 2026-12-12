import { Redis } from "ioredis";
import postgres from "postgres";
import { getConfig } from "./config";

export function openSql(databaseUrl: string) {
  return postgres(databaseUrl, {
    connect_timeout: 5,
    idle_timeout: 30,
    queue_timeout: 5,
    connection: { statement_timeout: 30000 },
  });
}

let sql: postgres.Sql | undefined;
export function getSql() {
  sql ??= openSql(getConfig().databaseUrl);
  return sql;
}

let redis: Redis | undefined;
export function getRedis() {
  if (!redis) {
    const url = getConfig().redisUrl;
    const endpoint = url.startsWith("unix://") ? decodeURIComponent(new URL(url).pathname) : url;
    redis = new Redis(endpoint, {
      connectTimeout: 3000,
      commandTimeout: 5000,
      maxRetriesPerRequest: 1,
    });
  }
  return redis;
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    redis?.disconnect();
    void sql?.end();
  });
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const maxBody = 512 * 1024;
export async function readJSON(request: Request): Promise<unknown> {
  const type = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (type !== "application/json") throw new HttpError(415, "expected_json");
  if (Number(request.headers.get("content-length")) > maxBody) {
    throw new HttpError(413, "payload_too_large");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "invalid_json");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > maxBody) {
      await reader.cancel();
      throw new HttpError(413, "payload_too_large");
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new HttpError(400, "invalid_json");
  }
}
