import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import * as oidc from "openid-client";
import { z } from "zod";
import type { Session, User, Viewer } from "../lib/api";
import { safeReturnTo } from "../lib/return";
import { getConfig, type School } from "./config";
import { getRedis, getSql, HttpError, readJSON } from "./db";

const sessionCookie = "mwu_session";
const callbackPath = "/api/v1/auth/callback/";
const sessionTTL = 7 * 24 * 60 * 60;
const loginTTL = 10 * 60;
const digestPattern = /^[a-f0-9]{64}$/;
const token = () => randomBytes(32).toString("base64url");
const digest = (raw: string) => createHash("sha256").update(raw).digest("hex");

function cookie(request: Request, name: string) {
  for (const part of request.headers.get("cookie")?.split(";") ?? []) {
    const pair = part.trim();
    if (pair.startsWith(`${name}=`)) return pair.slice(name.length + 1);
  }
  return "";
}

function setCookie(response: Response, pair: string, path: string, seconds: number) {
  const secure = getConfig().development ? "" : "; Secure";
  response.headers.append(
    "Set-Cookie",
    `${pair}; Path=${path}; Max-Age=${seconds}; HttpOnly; SameSite=Lax${secure}`,
  );
  return response;
}

type SessionData = Pick<Session, "userAgent" | "createdAt"> & { userId: string };

export async function createSession(userId: string, userAgent: string) {
  const raw = token();
  const key = digest(raw);
  const now = new Date();
  const seconds = Math.floor(now.getTime() / 1000);
  const data: SessionData = { userId, userAgent, createdAt: now.toISOString() };
  const index = `mwu:sessions:${userId}`;
  const results = await getRedis()
    .multi()
    .set(`mwu:session:${key}`, JSON.stringify(data), "EX", sessionTTL)
    .zremrangebyscore(index, "-inf", seconds)
    .zadd(index, seconds + sessionTTL, key)
    .expire(index, sessionTTL)
    .exec();
  if (!results || results.some(([error]) => error)) throw new HttpError(503, "unavailable");
  return `${sessionCookie}=${raw}`;
}

export async function userId(request: Request): Promise<string | null> {
  const raw = cookie(request, sessionCookie);
  if (!raw) return null;
  const data = await getRedis().get(`mwu:session:${digest(raw)}`);
  if (!data) return null;
  const { userId }: SessionData = JSON.parse(data);
  const expected = request.headers.get("X-Match-User");
  if (expected !== null && expected !== userId) throw new HttpError(409, "account_changed");
  return userId;
}

export async function requireUser(request: Request, complete = true) {
  const id = await userId(request);
  if (!id) throw new HttpError(401, "login_required");
  if (complete) {
    const [row] = await getSql()`SELECT username FROM users WHERE id=${id}`;
    if (!row?.username) throw new HttpError(403, "profile_required");
  }
  return id;
}

export async function sessions(request: Request, id: string): Promise<Session[]> {
  const redis = getRedis();
  const keys = await redis.zrangebyscore(
    `mwu:sessions:${id}`,
    Math.floor(Date.now() / 1000),
    "+inf",
  );
  const current = digest(cookie(request, sessionCookie));
  if (!keys.includes(current)) keys.push(current);
  const data = await redis.mget(...keys.map((key) => `mwu:session:${key}`));
  return data.flatMap((value, i) => {
    if (!value) return [];
    const { userId, userAgent, createdAt }: SessionData = JSON.parse(value);
    if (userId !== id) return [];
    return [{ id: keys[i], current: keys[i] === current, userAgent, createdAt }];
  });
}

// The primary record determines ownership. A missing or stale index must never
// keep a revoked cookie alive or give the caller access to another device.
const revoke = `
  local record = redis.call('GET', KEYS[1])
  if record and cjson.decode(record).userId == ARGV[1] then
    redis.call('DEL', KEYS[1])
  end
  redis.call('ZREM', KEYS[2], ARGV[2])
`;

export async function revokeSession(request: Request, key?: string) {
  const id = key === undefined ? await userId(request) : await requireUser(request, false);
  const current = digest(cookie(request, sessionCookie));
  const target = key ?? current;
  if (!digestPattern.test(target)) throw new HttpError(400, "invalid_session");
  if (id) {
    await getRedis().eval(revoke, 2, `mwu:session:${target}`, `mwu:sessions:${id}`, id, target);
  }
  const response = new Response(null, { status: 204 });
  return target === current ? setCookie(response, `${sessionCookie}=`, "/", 0) : response;
}

export async function profileViewer(
  request: Request,
): Promise<(Viewer & { showSchool: boolean }) | null> {
  const id = await userId(request);
  if (!id) return null;
  const [row] = await getSql()`
    SELECT username, display_name, show_school FROM users WHERE id=${id}`;
  if (!row) return null;
  return {
    id,
    username: row.username ?? "",
    displayName: row.display_name ?? "",
    complete: row.username !== null,
    showSchool: row.show_school,
  };
}

export function minimalViewer(user: Viewer | null): Viewer | null {
  if (!user) return null;
  const { id, username, displayName, complete } = user;
  return { id, username, displayName, complete };
}

export async function viewer(request: Request) {
  return minimalViewer(await profileViewer(request));
}

export async function profile(id: string): Promise<User> {
  const [row] = await getSql()`
    SELECT u.username, u.display_name, u.show_school, i.school_key, i.real_name
    FROM users u JOIN oidc_identities i ON i.user_id=u.id WHERE u.id=${id}`;
  if (!row) throw new HttpError(404, "not_found");
  const school = getConfig().schools.find((s) => s.key === row.school_key);
  return {
    id,
    username: row.username ?? "",
    displayName: row.display_name ?? "",
    complete: row.username !== null,
    showSchool: row.show_school,
    schoolKey: row.school_key,
    schoolNameZh: school?.nameZh ?? "",
    schoolNameEn: school?.nameEn ?? "",
    realName: row.real_name ?? "",
  };
}

const profileInput = z.object({
  username: z.string().regex(/^[a-z0-9_]{3,32}$/),
  displayName: z
    .string()
    .trim()
    .min(1)
    .refine((name) => !name.includes("\0") && Array.from(name).length <= 80),
  showSchool: z.boolean().default(false),
});

export async function updateProfile(request: Request) {
  const id = await requireUser(request, false);
  const parsed = profileInput.safeParse(await readJSON(request));
  if (!parsed.success) throw new HttpError(400, "invalid_profile");
  const { username, displayName, showSchool } = parsed.data;
  const updated = await getSql()`
    UPDATE users SET username=${username}, display_name=${displayName},
      show_school=${showSchool}, updated_at=now() WHERE id=${id}`;
  if (!updated.count) throw new HttpError(404, "not_found");
  if (new URL(request.url).searchParams.get("view") === "profile") {
    return { id, username, displayName, showSchool, complete: true };
  }
  return profile(id);
}

export async function identify(school: School, subject: string, name: string) {
  return getSql().begin(async (tx) => {
    const { issuer, key } = school;
    // Use the original lock key during mixed-version deployments.
    const lock = `${Buffer.byteLength(issuer)}:${issuer}${subject}`;
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${lock},0))`;
    const [identity] = await tx<{ user_id: string }[]>`
      UPDATE oidc_identities SET school_key=${key}, real_name=coalesce(nullif(${name},''), real_name)
      WHERE issuer=${issuer} AND subject=${subject} RETURNING user_id`;
    if (identity) return identity.user_id;
    const [account] = await tx<{ id: string }[]>`INSERT INTO users DEFAULT VALUES RETURNING id`;
    await tx`INSERT INTO oidc_identities(user_id,issuer,subject,school_key,real_name)
      VALUES(${account.id},${issuer},${subject},${key},nullif(${name},''))`;
    return account.id;
  });
}

// Keep existing transaction field names so pending callbacks survive a rollout.
type Login = { School: string; Verifier: string; Nonce: string; ReturnTo: string };
type ProviderCache = { until: number; promise: Promise<oidc.Configuration> };
const providers = new Map<string, ProviderCache>();

function provider(school: School) {
  const cached = providers.get(school.key);
  if (cached && cached.until > Date.now()) return cached.promise;
  const execute = [oidc.enableNonRepudiationChecks];
  if (getConfig().development) execute.push(oidc.allowInsecureRequests);
  const authenticate: oidc.ClientAuth = (server, client, body, headers) => {
    const methods = server.token_endpoint_auth_methods_supported;
    const auth =
      methods?.includes("client_secret_post") && !methods.includes("client_secret_basic")
        ? oidc.ClientSecretPost
        : oidc.ClientSecretBasic;
    auth(school.clientSecret)(server, client, body, headers);
  };
  const promise = oidc
    .discovery(new URL(school.issuer), school.clientId, undefined, authenticate, {
      execute,
      timeout: 10,
    })
    .catch((error) => {
      providers.delete(school.key);
      throw error;
    });
  providers.set(school.key, { until: Date.now() + 60 * 60 * 1000, promise });
  return promise;
}

function redirect(location: string) {
  return new Response(null, { status: 302, headers: { location } });
}

function wantsHTML(request: Request) {
  return request.headers.get("accept")?.includes("text/html");
}

type LoginError =
  | "denied"
  | "expired_login"
  | "invalid_login_state"
  | "invalid_school"
  | "identity_verification_failed"
  | "provider_unavailable";

function loginError(request: Request, error: LoginError, destination?: string) {
  let response: Response;
  if (error !== "denied" && !wantsHTML(request)) {
    const status =
      error === "provider_unavailable" ? 502 : error === "identity_verification_failed" ? 401 : 400;
    response = Response.json({ error }, { status });
  } else {
    const query = new URLSearchParams();
    if (error !== "denied" && error !== "expired_login") {
      query.set("error", error === "invalid_school" ? "invalid_login_state" : error);
    }
    if (destination) query.set("returnTo", destination);
    response = redirect(query.size ? `/login?${query}` : "/login");
  }
  response.headers.set("Vary", "Accept");
  return response;
}

export async function login(request: Request, key: string) {
  const { schools, publicUrl } = getConfig();
  const school = schools.find((s) => s.key === key);
  if (!school) throw new HttpError(404, "unknown_school");
  const tx: Login = {
    School: key,
    Verifier: oidc.randomPKCECodeVerifier(),
    Nonce: oidc.randomNonce(),
    ReturnTo: safeReturnTo(new URL(request.url).searchParams.get("returnTo")),
  };
  const proof = token();
  const state = digest(proof);
  const path = callbackPath + key;
  let url: URL;
  try {
    url = oidc.buildAuthorizationUrl(await provider(school), {
      response_type: "code",
      redirect_uri: publicUrl + path,
      scope: school.scopes.join(" "),
      state,
      nonce: tx.Nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(tx.Verifier),
      code_challenge_method: "S256",
    });
  } catch {
    return loginError(request, "provider_unavailable", tx.ReturnTo);
  }
  await getRedis().set(`mwu:login:${digest(state)}`, JSON.stringify(tx), "EX", loginTTL);
  return setCookie(redirect(url.href), `mwu_login_${state}=${proof}`, path, loginTTL);
}

async function verifyIdentity(
  client: oidc.Configuration,
  callbackUrl: URL,
  tx: Login,
  state: string,
  claim: string,
) {
  const tokens = await oidc.authorizationCodeGrant(client, callbackUrl, {
    expectedState: state,
    expectedNonce: tx.Nonce,
    pkceCodeVerifier: tx.Verifier,
  });
  const claims = tokens.claims();
  if (!claims?.sub) throw new Error("Missing subject");
  const value = claims[claim];
  let name = claim && typeof value === "string" ? value : "";
  if (claim && !name && client.serverMetadata().userinfo_endpoint) {
    // The optional private name is usable only for the same verified subject.
    const info = await oidc
      .fetchUserInfo(client, tokens.access_token, claims.sub)
      .catch(() => null);
    const value = info?.[claim];
    if (typeof value === "string") name = value;
  }
  return { subject: claims.sub, name };
}

export async function callback(request: Request, key: string) {
  const url = new URL(request.url);
  const params = url.searchParams;
  const state = params.get("state");
  if (!state || !digestPattern.test(state) || params.getAll("state").length !== 1) {
    return loginError(request, "invalid_login_state");
  }
  const cookieName = `mwu_login_${state}`;
  const transaction = `mwu:login:${digest(state)}`;
  const proof = cookie(request, cookieName);
  if (!proof) {
    const expired = wantsHTML(request) && !(await getRedis().exists(transaction));
    return loginError(request, expired ? "expired_login" : "invalid_login_state");
  }
  if (!timingSafeEqual(Buffer.from(digest(proof)), Buffer.from(state))) {
    return loginError(request, "invalid_login_state");
  }

  // Only the browser carrying this tab's proof may consume the transaction.
  const raw = await getRedis().getdel(transaction);
  const path = callbackPath + key;
  const finish = (response: Response) => setCookie(response, `${cookieName}=`, path, 0);
  if (!raw) return finish(loginError(request, "expired_login"));
  const tx: Login = JSON.parse(raw);
  const { schools, publicUrl } = getConfig();
  const school = schools.find((s) => s.key === key);
  if (!school || tx.School !== key) return finish(loginError(request, "invalid_school"));
  const destination = safeReturnTo(tx.ReturnTo);
  if (params.has("error")) {
    const reason = params.get("error") === "access_denied" ? "denied" : "provider_unavailable";
    return finish(loginError(request, reason, destination));
  }
  if (!params.get("code")) return finish(loginError(request, "invalid_login_state"));

  const client = await provider(school).catch(() => null);
  if (!client) return finish(loginError(request, "provider_unavailable", destination));
  // Derive redirect_uri from public_url even behind an internal HTTP proxy.
  const callbackUrl = new URL(publicUrl + path + url.search);
  const identity = await verifyIdentity(client, callbackUrl, tx, state, school.nameClaim).catch(
    () => null,
  );
  if (!identity) return finish(loginError(request, "identity_verification_failed", destination));
  const id = await identify(school, identity.subject, identity.name);
  const [row] = await getSql()`SELECT username FROM users WHERE id=${id}`;
  const location = row.username
    ? destination
    : `/settings/profile?returnTo=${encodeURIComponent(destination)}`;
  const session = await createSession(id, request.headers.get("user-agent") ?? "");
  return finish(setCookie(redirect(location), session, "/", sessionTTL));
}
