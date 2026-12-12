import { Redis } from "ioredis";
import postgres from "postgres";
import { getConfig } from "./config";

export function openSql(databaseUrl: string) {
  // postgres.js accepts arbitrary schemes and would treat unix:///path as a database on localhost.
  if (!/^postgres(?:ql)?:\/\//i.test(databaseUrl))
    throw new Error("Use a PostgreSQL URL with host=/socket/directory for local sockets");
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

export function redisSocketOptions(dsn: string) {
  const invalid = new Error(
    "Invalid Valkey socket URL. Use unix:///path?username=...&password=...&db=0",
  );
  const url = URL.parse(dsn);
  if (!url || !/^unix:\/\/\//i.test(dsn) || url.host || dsn.includes("#")) throw invalid;
  let path: string;
  try {
    path = decodeURIComponent(url.pathname);
    // URLSearchParams alone would silently replace malformed escapes in credentials.
    decodeURIComponent(url.search);
  } catch {
    throw invalid;
  }
  if (!path.startsWith("/") || path.endsWith("/") || path.includes("\0")) throw invalid;
  const params = url.searchParams;
  for (const key of params.keys()) {
    if (!["username", "password", "db"].includes(key) || params.getAll(key).length !== 1)
      throw invalid;
  }
  const username = params.get("username") ?? undefined;
  const password = params.get("password") ?? undefined;
  const db = params.get("db") ?? "0";
  if (!/^\d+$/.test(db) || !Number.isSafeInteger(Number(db)) || (username && !password))
    throw invalid;
  return { path, username, password, db: Number(db) };
}

let redis: Redis | undefined;
export function getRedis() {
  if (!redis) {
    const url = getConfig().redisUrl;
    const options = {
      connectTimeout: 3000,
      commandTimeout: 5000,
      maxRetriesPerRequest: 1,
    };
    redis = /^unix:/i.test(url)
      ? new Redis({ ...redisSocketOptions(url), ...options })
      : new Redis(url, options);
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
