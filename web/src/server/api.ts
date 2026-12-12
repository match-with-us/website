import {
  callback,
  login,
  profile,
  profileViewer,
  requireUser,
  revokeSession,
  sessions,
  updateProfile,
  userId,
  viewer,
} from "./auth";
import { handleCompetitions } from "./competitions";
import { getConfig, publicSchools } from "./config";
import { getRedis, getSql, HttpError } from "./db";

async function dispatch(request: Request) {
  const pathname = new URL(request.url).pathname;
  const { method } = request;
  if (pathname === "/healthz" && method === "GET") {
    try {
      await Promise.all([getSql()`SELECT 1`, getRedis().ping()]);
      return new Response("ok");
    } catch {
      throw new HttpError(503, "unavailable");
    }
  }
  if (!pathname.startsWith("/api/v1/")) throw new HttpError(404, "not_found");
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const origin = request.headers.get("origin");
    if (
      (origin && origin !== getConfig().publicUrl) ||
      request.headers.get("sec-fetch-site") === "cross-site"
    ) {
      throw new HttpError(403, "invalid_origin");
    }
  }

  const path = pathname.slice("/api/v1".length);
  if (method === "GET") {
    switch (path) {
      case "/site":
        return Response.json({ socialLinks: getConfig().socialLinks });
      case "/auth/providers":
        return Response.json(publicSchools());
      case "/viewer":
        return Response.json({ user: await viewer(request) });
      case "/me/profile":
        return Response.json({ user: await profileViewer(request) });
      case "/me": {
        const id = await userId(request);
        return Response.json({ user: id ? await profile(id) : null });
      }
      case "/me/sessions":
        return Response.json(await sessions(request, await requireUser(request, false)));
    }
    const auth = /^\/auth\/(login|callback)\/([a-z0-9-]+)$/.exec(path);
    if (auth) return auth[1] === "login" ? login(request, auth[2]) : callback(request, auth[2]);
  }
  if (method === "POST" && path === "/auth/logout") return revokeSession(request);
  if (method === "PATCH" && path === "/me")
    return Response.json({ user: await updateProfile(request) });
  if (method === "DELETE" && path.startsWith("/me/sessions/")) {
    return revokeSession(request, path.slice("/me/sessions/".length));
  }
  return handleCompetitions(request, path);
}

function errorResponse(error: unknown) {
  if (error instanceof HttpError)
    return Response.json({ error: error.message }, { status: error.status });
  const code = error instanceof Error && "code" in error ? error.code : undefined;
  switch (code) {
    case "23505":
      return Response.json({ error: "conflict" }, { status: 409 });
    case "23503":
    case "23514":
    case "22021":
      return Response.json({ error: "invalid_input" }, { status: 400 });
    case "57014":
    case "CONNECT_TIMEOUT":
    case "QUEUE_TIMEOUT":
    case "QUERY_TIMEOUT":
      return Response.json({ error: "request_timeout" }, { status: 504 });
    default:
      // Never log a callback URL, token, or database values.
      console.error("API request failed", error instanceof Error ? error.name : "unknown", code);
      return Response.json({ error: "internal_error" }, { status: 500 });
  }
}

export async function handleApi(request: Request): Promise<Response> {
  const response = await dispatch(request).catch(errorResponse);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
