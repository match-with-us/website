import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import OAuth from "@node-oauth/oauth2-server";
import { getConfig } from "./config";
import { getRedis, HttpError } from "./db";

export const MCP_SCOPE = "competitions:create";
export const resource = () => `${getConfig().publicUrl}/mcp`;
export const randomToken = () => randomBytes(32).toString("base64url");
export const digest = (raw: string) => createHash("sha256").update(raw).digest("hex");
const matches = (raw: string, hash: string) =>
  timingSafeEqual(Buffer.from(digest(raw)), Buffer.from(hash));
const pendingClientTTL = 3600;
const clientTTL = 90 * 86400;
const refreshTTL = 30 * 86400;
const codeTTL = 120;
const accessTTL = 900;
const scope = [MCP_SCOPE];
const clientKey = (id: string) => `mwu:oauth:client:${id}`;
const codeKey = (code: string) => `mwu:oauth:code:${digest(code)}`;
const grantKey = (id: string) => `mwu:oauth:grant:${id}`;
const indexKey = (owner: string) => `mwu:oauth:connections:${owner}`;

export type Client = {
  id: string;
  name: string;
  redirectUris: string[];
  grants: string[];
  method: string;
  secretHash?: string;
};
type Permission = {
  id: string;
  owner: string;
  clientId: string;
  clientName: string;
  redirectUri: string;
  createdAt: string;
  resource: string;
  scope: string;
};
type Grant = {
  permission: Permission;
  access: string;
  refresh: string;
  accessExpires: number;
};

export async function addClient(client: Client) {
  // Abandoned anonymous registrations expire quickly. Issuing a token extends the registration.
  await getRedis().set(clientKey(client.id), JSON.stringify(client), "EX", pendingClientTTL);
}

export async function findClient(id: string): Promise<Client | null> {
  if (!/^[\w-]{43}$/.test(id)) return null;
  const raw = await getRedis().get(clientKey(id));
  return raw ? JSON.parse(raw) : null;
}

export async function authenticateClient(id: string, secret: string | undefined, method: string) {
  const client = await findClient(id);
  if (!client || method !== client.method) return null;
  if (client.secretHash && (!secret || !matches(secret, client.secretHash))) return null;
  return client;
}

export async function connections(owner: string) {
  const redis = getRedis();
  const index = indexKey(owner);
  await redis.zremrangebyscore(index, "-inf", Date.now());
  const ids = await redis.zrevrange(index, 0, -1);
  if (!ids.length) return [];
  const rows = await redis.mget(ids.map(grantKey));
  return rows.flatMap((raw) => {
    if (!raw) return [];
    const { permission }: Grant = JSON.parse(raw);
    const { id, clientName, redirectUri, createdAt } = permission;
    return permission.owner === owner ? [{ id, clientName, redirectUri, createdAt }] : [];
  });
}

async function grantFor(id: string): Promise<Grant | null> {
  const raw = await getRedis().get(grantKey(id));
  if (!raw) return null;
  const grant: Grant = JSON.parse(raw);
  const p = grant.permission;
  return p.scope === MCP_SCOPE && p.resource === resource() && p.id === id ? grant : null;
}

export async function disconnect(owner: string, id: string) {
  const grant = await grantFor(id);
  if (grant?.permission.owner !== owner) return;
  const redis = getRedis();
  await redis.del(grantKey(id));
  await redis.zrem(indexKey(owner), id);
}

// A random connection ID allows a single Redis lookup. Only a matching secret
// authorizes a request. Rotating or deleting the grant invalidates both tokens.
const tokenFor = async (_client: OAuth.Client, user: OAuth.User) =>
  `${user.permission.id}.${randomToken()}`;

async function tokenGrant(token: string) {
  if (!/^[a-f0-9-]{36}\.[\w-]{43}$/.test(token)) return null;
  return grantFor(token.slice(0, 36));
}

export async function revokeToken(token: string, client: string) {
  const g = await tokenGrant(token);
  if (!g || g.permission.clientId !== client) return;
  if (matches(token, g.refresh) || matches(token, g.access)) {
    await disconnect(g.permission.owner, g.permission.id);
  }
}

async function getAccessToken(accessToken: string) {
  const grant = await tokenGrant(accessToken);
  if (!grant || grant.accessExpires <= Date.now() || !matches(accessToken, grant.access))
    return null;
  return {
    accessToken,
    scope,
    accessTokenExpiresAt: new Date(grant.accessExpires),
    user: { permission: grant.permission },
    client: { id: grant.permission.clientId, grants: ["authorization_code"] },
  };
}

export async function mcpUser(request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || !getConfig().mcpEnabled) return null;
  return (await getAccessToken(token))?.user.permission.owner ?? null;
}

// Compare and rotate in a single operation so a concurrent refresh cannot
// recreate a revoked grant. Retain the old digest to detect subsequent reuse.
const saveGrant = `
local old = redis.call("get", KEYS[1])
if ARGV[1] ~= "" then
  if not old or cjson.decode(old).refresh ~= ARGV[1] then return 0 end
  redis.call("set", KEYS[3], "1", "EX", ARGV[3])
elseif old then return 0 end
redis.call("set", KEYS[1], ARGV[2], "EX", ARGV[3])
redis.call("zadd", KEYS[2], ARGV[4], ARGV[5])
redis.call("expire", KEYS[2], ARGV[7])
redis.call("expire", KEYS[4], ARGV[6])
return 1`;

type Code = Pick<
  OAuth.AuthorizationCode,
  "codeChallenge" | "codeChallengeMethod" | "redirectUri"
> & {
  permission: Permission;
  expiresAt: number;
};

export async function issueCode(
  owner: string,
  client: Client,
  redirectUri: string,
  codeChallenge: string,
) {
  if (!client.redirectUris.includes(redirectUri)) {
    throw new HttpError(400, "invalid_redirect_uri");
  }
  const code = randomToken();
  const record: Code = {
    redirectUri,
    codeChallenge,
    codeChallengeMethod: "S256",
    permission: {
      owner,
      id: randomUUID(),
      clientName: client.name,
      clientId: client.id,
      redirectUri: new URL(redirectUri).href,
      createdAt: new Date().toISOString(),
      resource: resource(),
      scope: MCP_SCOPE,
    },
    expiresAt: Date.now() + codeTTL * 1000,
  };
  await getRedis().set(codeKey(code), JSON.stringify(record), "EX", codeTTL);
  return code;
}

// The browser consent route authenticates the user. The OAuth library handles
// grant validation, PKCE, exact redirect comparison and token exchange.
export function exchangeServer(method: string) {
  const model: OAuth.RefreshTokenModel &
    Pick<OAuth.AuthorizationCodeModel, "getAuthorizationCode" | "revokeAuthorizationCode"> = {
    getClient: (id, secret) => authenticateClient(id, secret, method),
    getAccessToken,
    generateAccessToken: tokenFor,
    generateRefreshToken: tokenFor,
    async getAuthorizationCode(authorizationCode) {
      const raw = await getRedis().get(codeKey(authorizationCode));
      if (!raw) return null;
      const { permission, expiresAt, ...fields }: Code = JSON.parse(raw);
      if (permission.resource !== resource() || permission.scope !== MCP_SCOPE) return null;
      return {
        ...fields,
        authorizationCode,
        client: { id: permission.clientId, grants: ["authorization_code"] },
        user: { permission },
        scope,
        expiresAt: new Date(expiresAt),
      };
    },
    async revokeAuthorizationCode(code) {
      return (await getRedis().del(codeKey(code.authorizationCode))) === 1;
    },
    async getRefreshToken(refreshToken) {
      const grant = await tokenGrant(refreshToken);
      if (!grant) return null;
      const { permission, refresh } = grant;
      if (!matches(refreshToken, refresh)) {
        if (await getRedis().exists(`mwu:oauth:used:${digest(refreshToken)}`)) {
          await disconnect(permission.owner, permission.id);
        }
        return null;
      }
      return {
        refreshToken,
        client: { id: permission.clientId, grants: ["refresh_token"] },
        user: { permission, refresh },
        scope,
      };
    },
    // saveToken atomically checks and consumes the refresh token.
    async revokeToken(token) {
      return token.user.refresh === digest(token.refreshToken);
    },
    async saveToken(token, client, user) {
      const permission: Permission = user.permission;
      if (!token.refreshToken || !token.accessTokenExpiresAt)
        throw new OAuth.InvalidGrantError("Invalid grant");
      const grant: Grant = {
        permission,
        access: digest(token.accessToken),
        refresh: digest(token.refreshToken),
        accessExpires: token.accessTokenExpiresAt.getTime(),
      };
      const refreshable = client.grants.includes("refresh_token");
      const lifetime = refreshable ? refreshTTL : accessTTL;
      const saved = await getRedis().eval(
        saveGrant,
        4,
        grantKey(permission.id),
        indexKey(permission.owner),
        `mwu:oauth:used:${user.refresh ?? ""}`,
        clientKey(client.id),
        user.refresh ?? "",
        JSON.stringify(grant),
        lifetime,
        Date.now() + lifetime * 1000,
        permission.id,
        clientTTL,
        refreshTTL,
      );
      if (!saved) throw new OAuth.InvalidGrantError("Invalid grant");
      return {
        ...token,
        accessToken: token.accessToken,
        refreshToken: refreshable ? token.refreshToken : undefined,
        client,
        user,
      };
    },
  };
  return new OAuth({
    model,
    requirePKCE: true,
    accessTokenLifetime: accessTTL,
    refreshTokenLifetime: refreshTTL,
    requireClientAuthentication: { authorization_code: false, refresh_token: false },
  });
}
