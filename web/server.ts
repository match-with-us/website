import { getConfig } from "./src/server/config";

const entry = "./dist/server/server.js";
const { default: start } = await import(entry);
const config = getConfig();
const listen = new URL(`http://${config.listen.startsWith(":") ? "0.0.0.0" : ""}${config.listen}`);
const hostname = listen.hostname.replace(/^\[|\]$/g, "");
const port = Number(listen.port || 80);
const paths = new Map<string, Bun.BunFile>();
for await (const path of new Bun.Glob("**/*").scan("dist/client")) {
  paths.set(`/${path}`, Bun.file(`dist/client/${path}`));
}

async function serve(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname.endsWith(".gz")) return new Response(null, { status: 404 });
  const encoding = request.headers
    .get("accept-encoding")
    ?.match(/(?:^|,)\s*gzip(?:\s*;\s*q\s*=\s*([\d.]+))?\s*(?:,|$)/i);
  const gzip = encoding && Number(encoding[1] ?? 1) > 0;
  const file = paths.get(pathname);
  if (file && (request.method === "GET" || request.method === "HEAD")) {
    const headers = new Headers({
      "Content-Type": file.type,
      "Cache-Control": pathname.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "public, max-age=3600",
      Vary: "Accept-Encoding",
    });
    const compressed = gzip ? paths.get(`${pathname}.gz`) : undefined;
    if (compressed) headers.set("Content-Encoding", "gzip");
    return new Response(compressed ?? file, { headers });
  }
  if (pathname.startsWith("/assets/")) return new Response(null, { status: 404 });
  const response: Response = await start.fetch(request);
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  if (!headers.has("Referrer-Policy"))
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", "private, no-store");
  if (
    response.body &&
    gzip &&
    !headers.has("Content-Encoding") &&
    /^(text\/html|application\/json|application\/x-ndjson)/.test(headers.get("content-type") ?? "")
  ) {
    headers.set("Content-Encoding", "gzip");
    headers.delete("Content-Length");
    headers.append("Vary", "Accept-Encoding");
    return new Response(response.body.pipeThrough(new CompressionStream("gzip")), {
      headers,
      status: response.status,
    });
  }
  return new Response(response.body, { headers, status: response.status });
}

const app = Bun.serve({ hostname, port, maxRequestBodySize: 512 * 1024, fetch: serve });
console.info("Match with Us listening on", app.url.href);
