import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { z } from "zod";
import type { Provider, Site } from "../lib/api";

// Expand explicit placeholders after parsing so credentials cannot change YAML structure.
const configured = z
  .string()
  .transform((value) =>
    value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, name: string) => {
      const variable = process.env[name];
      if (variable === undefined) throw new Error(`Environment variable ${name} is unset`);
      return variable;
    }),
  )
  .pipe(z.string().min(1));

export function validHttp(value: string) {
  if (!/^https?:\/\//.test(value) || /[\s\\]/.test(value) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password;
}

const school = z
  .strictObject({
    key: z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/),
    name_zh: z.string().min(1),
    name_en: z.string().min(1),
    issuer: configured,
    client_id: configured,
    client_secret: configured,
    scopes: z.array(z.string().regex(/^\S+$/)).default([]),
    name_claim: z.string().default(""),
  })
  .transform((s) => ({
    key: s.key,
    nameZh: s.name_zh,
    nameEn: s.name_en,
    issuer: s.issuer,
    clientId: s.client_id,
    clientSecret: s.client_secret,
    scopes: s.scopes.length
      ? s.scopes.filter((scope) => scope !== "offline_access")
      : ["openid", "profile"],
    nameClaim: s.name_claim,
  }));
export type School = z.output<typeof school>;

const schema = z.strictObject({
  listen: z.string().default(":8080"),
  public_url: configured,
  database_url: configured,
  redis_url: configured,
  development: z.boolean().default(false),
  mcp_enabled: z.boolean().default(true),
  schools: z.array(school).default([]),
  social_links: z
    .array(
      z.strictObject({
        label: z.string().trim().min(1),
        url: z.string().refine(validHttp),
      }),
    )
    .default([]),
});

function communityLinks(configured: Site["socialLinks"]) {
  const links = new Map([
    ["x", { label: "X", url: "" }],
    ["discord", { label: "Discord", url: "" }],
  ]);
  for (const { label, url } of configured) {
    const key = label.toLowerCase();
    links.set(key, { label: links.get(key)?.label ?? label, url });
  }
  return Array.from(links.values());
}

export function parseConfig(yaml: string) {
  const c = schema.parse(parse(yaml));
  const publicUrl = c.public_url.replace(/\/+$/, "");
  const validEndpoint = (value: string) =>
    validHttp(value) && !/[?#]/.test(value) && (c.development || value.startsWith("https://"));
  if (!validEndpoint(publicUrl) || new URL(publicUrl).pathname !== "/") {
    throw new Error("public_url must be an absolute origin (HTTPS in production)");
  }
  const keys = new Set<string>();
  const issuers = new Set<string>();
  for (const s of c.schools) {
    if (
      !validEndpoint(s.issuer) ||
      !s.scopes.includes("openid") ||
      keys.has(s.key) ||
      issuers.has(s.issuer)
    ) {
      throw new Error(`Invalid or duplicate OIDC school ${s.key}`);
    }
    keys.add(s.key);
    issuers.add(s.issuer);
  }
  return {
    listen: c.listen,
    publicUrl: new URL(publicUrl).origin,
    databaseUrl: c.database_url,
    redisUrl: c.redis_url,
    development: c.development,
    mcpEnabled: c.mcp_enabled && c.schools.length > 0,
    schools: c.schools,
    socialLinks: c.social_links,
    communityLinks: communityLinks(c.social_links),
  };
}

let config: ReturnType<typeof parseConfig> | undefined;
export function getConfig() {
  config ??= parseConfig(
    readFileSync(process.env.MATCH_CONFIG ?? "../deploy/development.yaml", "utf8"),
  );
  return config;
}

export function publicSchools(): Provider[] {
  return getConfig().schools.map(({ key, nameZh, nameEn }) => ({ key, nameZh, nameEn }));
}
