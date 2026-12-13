import OAuth from "@node-oauth/oauth2-server";
import { z } from "zod";
import { requireUser } from "./auth";
import { getConfig, validHttp } from "./config";
import { getRedis, HttpError, readJSON } from "./db";
import {
  addClient,
  authenticateClient,
  connections,
  digest,
  disconnect,
  exchangeServer,
  findClient,
  issueCode,
  MCP_SCOPE,
  randomToken,
  resource,
  revokeToken,
} from "./oauth-store";

export { MCP_SCOPE, mcpUser } from "./oauth-store";
export const protectedResourceMetadata = () =>
  `${getConfig().publicUrl}/.well-known/oauth-protected-resource/mcp`;

const grants = ["authorization_code", "refresh_token"] as const;
const methods = ["none", "client_secret_basic", "client_secret_post"] as const;
const consentTTL = 600;
const opaque = z.string().regex(/^[\w-]{43}$/);

function metadata(path: string) {
  const issuer = getConfig().publicUrl;
  const scopes_supported = [MCP_SCOPE];
  if (path === "/.well-known/oauth-authorization-server") {
    return Response.json({
      issuer,
      authorization_endpoint: `${issuer}/oauth/authorize`,
      registration_endpoint: `${issuer}/oauth/register`,
      token_endpoint: `${issuer}/oauth/token`,
      revocation_endpoint: `${issuer}/oauth/revoke`,
      response_types_supported: ["code"],
      grant_types_supported: grants,
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: methods,
      revocation_endpoint_auth_methods_supported: methods,
      authorization_response_iss_parameter_supported: true,
      scopes_supported,
    });
  }
  if (
    path === "/.well-known/oauth-protected-resource/mcp" ||
    path === "/.well-known/oauth-protected-resource"
  ) {
    return Response.json({
      resource: resource(),
      authorization_servers: [issuer],
      bearer_methods_supported: ["header"],
      scopes_supported,
    });
  }
  throw new HttpError(404, "not_found");
}

function validRedirect(value: string) {
  if (!validHttp(value) || value.includes("#")) return false;
  const url = new URL(value);
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    return false;
  return !["code", "state", "iss", "error"].some((k) => url.searchParams.has(k));
}

const registration = z.object({
  client_name: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[^\p{Cc}\p{Cf}]+$/u)
    .optional(),
  redirect_uris: z.array(z.string().max(1024).refine(validRedirect)).min(1).max(8),
  token_endpoint_auth_method: z.enum(methods).default("client_secret_basic"),
  grant_types: z
    .array(z.enum(grants))
    .max(2)
    .default([...grants]),
  response_types: z.tuple([z.literal("code")]).default(["code"]),
  scope: z.literal(MCP_SCOPE).optional(),
});

// Bound unauthenticated writes even on deployments without proxy rate limits.
async function limit(kind: string, perMinute: number) {
  const key = `mwu:oauth:limit:${kind}:${Math.floor(Date.now() / 60000)}`;
  const redis = getRedis();
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 120);
  if (count > perMinute) throw new HttpError(429, "temporarily_unavailable");
}

async function register(request: Request) {
  const parsed = registration.safeParse(await readJSON(request));
  if (!parsed.success || !parsed.data.grant_types.includes("authorization_code"))
    throw new HttpError(400, "invalid_client_metadata");
  await limit("registration", 30);
  const info = parsed.data;
  const id = randomToken();
  const secret = info.token_endpoint_auth_method === "none" ? undefined : randomToken();
  const name = info.client_name ?? new URL(info.redirect_uris[0]).host;
  await addClient({
    id,
    name,
    redirectUris: info.redirect_uris,
    grants: info.grant_types,
    method: info.token_endpoint_auth_method,
    secretHash: secret && digest(secret),
  });
  return Response.json(
    {
      ...info,
      client_name: name,
      client_id: id,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      ...(secret && { client_secret: secret, client_secret_expires_at: 0 }),
    },
    { status: 201 },
  );
}

function checkParameters(params: URLSearchParams) {
  if (new Set(params.keys()).size !== params.size) throw new HttpError(400, "invalid_request");
  if (params.has("scope") && params.get("scope") !== MCP_SCOPE)
    throw new HttpError(400, "invalid_scope");
  if (params.has("resource") && params.get("resource") !== resource())
    throw new HttpError(400, "invalid_target");
}

const authorization = z.object({
  response_type: z.literal("code"),
  client_id: opaque,
  redirect_uri: z.string().max(1024),
  code_challenge_method: z.literal("S256"),
  code_challenge: opaque,
  state: z.string().max(1024).optional(),
});

function consentCookie(id: string, value = "") {
  const secure = getConfig().development ? "" : "; Secure";
  return `mwu_connect_${id}=${value}; Path=/oauth/consent; Max-Age=${value ? consentTTL : 0}; HttpOnly; SameSite=Lax${secure}`;
}

async function authorize(params: URLSearchParams) {
  checkParameters(params);
  const parsed = authorization.safeParse(Object.fromEntries(params));
  if (!parsed.success) throw new HttpError(400, "invalid_request");
  const info = parsed.data;
  const client = await findClient(info.client_id);
  if (!client?.redirectUris.includes(info.redirect_uri))
    throw new HttpError(400, "invalid_redirect_uri");
  await limit("authorization", 120);
  const proof = randomToken();
  const id = digest(proof);
  await getRedis().set(`mwu:oauth:consent:${id}`, JSON.stringify(info), "EX", consentTTL);
  return new Response(null, {
    status: 302,
    headers: { location: `/connect?request=${id}`, "Set-Cookie": consentCookie(id, proof) },
  });
}

const decision = z.strictObject({ request: z.string(), allow: z.boolean() });

async function consent(request: Request, url: URL, owner: string) {
  const post = request.method === "POST";
  const parsed = post ? decision.safeParse(await readJSON(request)) : null;
  if (parsed && !parsed.success) throw new HttpError(400, "invalid_request");
  const id = parsed?.data.request ?? url.searchParams.get("request");
  if (!id || !/^[0-9a-f]{64}$/.test(id)) throw new HttpError(400, "invalid_request");
  const proof = request.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`mwu_connect_${id}=`))
    ?.split("=")[1];
  if (!proof || digest(proof) !== id) throw new HttpError(403, "invalid_request");
  const redis = getRedis();
  const key = `mwu:oauth:consent:${id}`;
  const raw = post ? await redis.getdel(key) : await redis.get(key);
  if (!raw) throw new HttpError(404, "expired_request");
  const tx: z.output<typeof authorization> = JSON.parse(raw);
  const client = await findClient(tx.client_id);
  if (!client?.redirectUris.includes(tx.redirect_uri)) throw new HttpError(400, "invalid_client");
  if (!parsed)
    return Response.json({
      clientName: client.name,
      redirectUri: new URL(tx.redirect_uri).href,
      scope: MCP_SCOPE,
    });
  const redirect = new URL(tx.redirect_uri);
  if (tx.state) redirect.searchParams.set("state", tx.state);
  redirect.searchParams.set("iss", getConfig().publicUrl);
  if (parsed.data.allow)
    redirect.searchParams.set(
      "code",
      await issueCode(owner, client, tx.redirect_uri, tx.code_challenge),
    );
  else redirect.searchParams.set("error", "access_denied");
  return Response.json(
    { redirect: redirect.href },
    { headers: { "Set-Cookie": consentCookie(id) } },
  );
}

async function tokenRequest(request: Request, revoke: boolean) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/x-www-form-urlencoded")
    throw new HttpError(400, "invalid_request");
  const raw = await request.text();
  if (raw.length > 16384) throw new HttpError(400, "invalid_request");
  const params = new URLSearchParams(raw);
  checkParameters(params);
  const body = Object.fromEntries(params);
  const authorization = request.headers.get("authorization");
  const method = authorization
    ? "client_secret_basic"
    : body.client_secret
      ? "client_secret_post"
      : "none";
  if (authorization && (!/^Basic \S+$/i.test(authorization) || body.client_secret !== undefined)) {
    throw new HttpError(400, "invalid_request");
  }
  if (revoke) {
    if (!body.token) throw new HttpError(400, "invalid_request");
    const [id, secret, extra] = authorization
      ? Buffer.from(authorization.slice(6), "base64").toString().split(":")
      : [body.client_id, body.client_secret];
    if (extra !== undefined || !(await authenticateClient(id, secret, method)))
      throw new HttpError(401, "invalid_client");
    await revokeToken(body.token, id);
    return new Response(null, { status: 200 });
  }
  const headers = Object.fromEntries(request.headers);
  headers["content-length"] = String(Buffer.byteLength(raw));
  const response = new OAuth.Response();
  const req = new OAuth.Request({ method: "POST", headers, query: {}, body });
  await exchangeServer(method).token(req, response);
  return Response.json(response.body);
}

async function dispatch(request: Request) {
  const { publicUrl, mcpEnabled } = getConfig();
  if (!mcpEnabled) throw new HttpError(404, "not_found");
  const { method } = request;
  const url = new URL(request.url);
  const path = url.pathname;
  if (method === "GET" && path.startsWith("/.well-known/")) return metadata(path);
  if (method === "GET" && path === "/oauth/authorize") return authorize(url.searchParams);
  if (method === "POST" && path === "/oauth/register") return register(request);
  if (method === "POST" && (path === "/oauth/token" || path === "/oauth/revoke"))
    return tokenRequest(request, path.endsWith("/revoke"));

  if (
    method !== "GET" &&
    (request.headers.get("origin") !== publicUrl || !request.headers.has("X-Match-User"))
  )
    throw new HttpError(403, "invalid_origin");
  const owner = await requireUser(request);
  if ((method === "POST" || method === "GET") && path === "/oauth/consent")
    return consent(request, url, owner);
  if (method === "GET" && path === "/oauth/connections")
    return Response.json(await connections(owner));
  const id = /^\/oauth\/connections\/([a-f0-9-]{36})$/.exec(path)?.[1];
  if (method === "DELETE" && id) {
    await disconnect(owner, id);
    return new Response(null, { status: 204 });
  }
  throw new HttpError(404, "not_found");
}

export async function handleOAuth(request: Request) {
  const response = await dispatch(request).catch((error: unknown) => {
    if (error instanceof HttpError)
      return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof OAuth.OAuthError && error.code < 500)
      return Response.json({ error: error.name }, { status: error.code });
    return Response.json({ error: "server_error" }, { status: 503 });
  });
  response.headers.set("Cache-Control", "no-store");
  if (response.status === 401 && request.headers.get("authorization")?.startsWith("Basic "))
    response.headers.set("WWW-Authenticate", 'Basic realm="Match with Us"');
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
