import { redirect } from "@tanstack/react-router";
import {
  getCookie,
  getRequest,
  setResponseHeader,
  setResponseStatus,
} from "@tanstack/react-start/server";
import { loginHref, pagePath, type Viewer } from "../lib/api";
import { directoryHeading, type Language, preferredLanguage, resources } from "../lib/i18n";
import type { Theme } from "../lib/locale";
import { safeReturnTo } from "../lib/return";
import { localDay } from "../lib/time";
import { minimalViewer, profile, profileViewer, sessions, viewer } from "./auth";
import { calendarEvents, competitionPage, getCompetition, tagDimensions } from "./competitions";
import { getConfig, publicSchools } from "./config";
import { HttpError } from "./db";

export interface PageData {
  language: Language;
  theme: Theme;
  collapsed: boolean;
  today: string;
  canSignIn: boolean;
  socialLinks: { url: string; label: string }[];
  title: string;
  description: string;
  canonical: string;
  noindex: boolean;
  status: number;
  creationKey?: string;
  mcpUrl?: string;
  resources: Record<string, object> & { "/viewer": { user: Viewer | null } };
}

const aliases = new Map([
  ["/profile", "/settings/profile"],
  ["/setting", "/settings/security"],
  ["/settings", "/settings/profile"],
]);

function redirectTo(href: string): never {
  throw redirect({ href, statusCode: 302 });
}

function authorize(path: string, params: URLSearchParams, here: string, user: Viewer | null) {
  const protectedPage =
    path === "/dashboard" ||
    path.startsWith("/settings/") ||
    path === "/forum" ||
    path === "/connect" ||
    path === "/competition/new" ||
    path.endsWith("/edit") ||
    (path === "/competition" && ["personal", "authored"].includes(params.get("scope") || ""));
  if (protectedPage && !user) redirectTo(loginHref(here));
  if (protectedPage && !user?.complete && path !== "/settings/profile")
    redirectTo(`/settings/profile?returnTo=${encodeURIComponent(here)}`);
  if (path === "/login" && user) {
    const to = safeReturnTo(params.get("returnTo"));
    redirectTo(user.complete ? to : `/settings/profile?returnTo=${encodeURIComponent(to)}`);
  }
}

// Do not hold up the shell on slow optional queries. The browser fetches missing resources.
async function homeData(page: PageData, scope: "global" | "personal") {
  const month = page.today.slice(0, 7);
  const id = page.resources["/viewer"].user?.id ?? null;
  const tasks: Record<string, Promise<object>> = {
    [`/calendar?month=${month}&scope=${scope}`]: calendarEvents(month, scope, id),
  };
  for (const name of scope === "personal" ? ["global", "personal"] : ["global"]) {
    tasks[pagePath(`/competitions?scope=${name}`, "dashboard")] = competitionPage(
      new URLSearchParams({ scope: name }),
      id,
      "dashboard",
    );
  }
  const ready: Record<string, object> = {};
  const jobs = Object.entries(tasks).map(async ([path, task]) => {
    ready[path] = await task;
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, 250);
  });
  await Promise.race([Promise.allSettled(jobs), deadline]);
  clearTimeout(timer);
  Object.assign(page.resources, ready);
}

export async function loadPage(here: string): Promise<PageData> {
  const request = getRequest();
  const config = getConfig();
  const { pathname, search, searchParams: params } = new URL(here, config.publicUrl);
  const path = pathname.replace(/\/$/, "") || "/";
  const alias = aliases.get(path);
  if (alias) redirectTo(alias + search);
  const language = preferredLanguage(
    getCookie("mwu_lang") ?? null,
    (request.headers.get("accept-language") ?? "")
      .split(",")
      .map((lang) => lang.split(";")[0].trim()),
  );
  const t = resources[language].translation;
  const theme = getCookie("mwu_theme");
  setResponseHeader("Cache-Control", "private, no-store");
  setResponseHeader("Content-Language", language);
  setResponseHeader("Vary", "Cookie, Accept-Language, Accept-Encoding");
  const personal = path === "/settings/profile" ? await profileViewer(request) : null;
  const user = path === "/settings/profile" ? minimalViewer(personal) : await viewer(request);
  authorize(path, params, here, user);
  const page: PageData = {
    language,
    theme: theme === "dark" || theme === "light" ? theme : "system",
    today: localDay(new Date()),
    collapsed: getCookie("mwu_sidebar") === "collapsed",
    canSignIn: config.schools.length > 0,
    socialLinks: config.communityLinks,
    title: "",
    description: "",
    canonical: config.publicUrl + path,
    noindex: Boolean(search || user),
    status: 200,
    resources: { "/viewer": { user } },
  };
  const seed = page.resources;
  const id = user?.id ?? null;
  async function list(query: string) {
    seed[pagePath(`/competitions?${query}`)] = await competitionPage(
      new URLSearchParams(query),
      id,
    );
  }
  try {
    if (path === "/") {
      await homeData(page, "global");
      page.description = t.home.heroDescription;
    } else if (path === "/dashboard") {
      await homeData(page, "personal");
      page.title = t.navigation.dashboard;
    } else if (path === "/login") {
      page.title = t.account.signIn;
      page.description = t.account.chooseSchool;
      seed["/auth/providers"] = publicSchools();
    } else if (path === "/competition") {
      Object.assign(page, directoryHeading(language, params.get("scope")));
      [seed["/tags"]] = await Promise.all([tagDimensions(), list(params.toString())]);
    } else if (path === "/competition/new") {
      page.title = t.editor.create;
      page.creationKey = crypto.randomUUID();
      if (config.mcpEnabled) page.mcpUrl = `${config.publicUrl}/mcp`;
      seed["/tags"] = await tagDimensions();
    } else if (path === "/settings/profile" && user) {
      page.title = t.navigation.profile;

      seed["/me/profile"] = { user: personal };
      if (user.complete) await list("scope=authored&page=1");
    } else if (path === "/connect") {
      page.title = t.imports.consentTitle;
      setResponseHeader("Content-Security-Policy", "frame-ancestors 'none'");
      setResponseHeader("Referrer-Policy", "no-referrer");
      if (!config.mcpEnabled) throw new HttpError(404, "not_found");
    } else if (path === "/settings/security" && user) {
      if (config.mcpEnabled) page.mcpUrl = `${config.publicUrl}/mcp`;
      page.title = t.navigation.security;
      const [identity, devices] = await Promise.all([
        profile(user.id),
        sessions(request, user.id).catch(() => null),
      ]);
      seed["/me"] = { user: identity };
      if (devices) seed["/me/sessions"] = devices;
    } else if (path === "/settings/preferences") page.title = t.navigation.preferences;
    else if (path === "/forum") page.title = t.navigation.forum;
    else if (path === "/terms" || path === "/privacy")
      page.title = t.policy[path.slice(1) as "terms" | "privacy"];
    else {
      const match = /^\/competition\/([\da-f-]{36})(\/edit)?$/i.exec(path);
      if (!match) throw new HttpError(404, "not_found");
      const item = await getCompetition(match[1], id);

      if (match[2]) {
        if (item.author.id !== id) throw new HttpError(403, "forbidden");
        page.title = t.editor.edit;
        seed["/tags"] = await tagDimensions();
      } else {
        page.title = item.title;
        page.description = item.summary;
      }
      seed[`/competitions/${match[1]}`] = item;
    }
  } catch (error) {
    page.status = error instanceof HttpError ? error.status : 503;
    if (page.status >= 500)
      console.error("Page load failed", path, error instanceof Error ? error.name : "unknown");
    // Server function responses must remain readable on client-side navigations.
    if (!new URL(request.url).pathname.startsWith("/_serverFn/")) setResponseStatus(page.status);
    page.noindex = true;
    page.title =
      page.status === 404
        ? t.common.notFound
        : page.status === 403
          ? t.common.accessDenied
          : page.status === 400
            ? t.common.badRequest
            : t.common.serviceError;
  }
  page.title = page.title ? `${page.title} · Match with Us` : "Match with Us";
  page.description ||= page.title;
  return page;
}
