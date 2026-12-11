// Compile localized React presentation into Go HTML templates. Request data
// passes through html/template's context-sensitive escaping at serve time.
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CalendarFrame } from "@/components/Calendar";
import { ActionLink, ErrorPage } from "@/components/common";
import { DetailAction } from "@/components/DetailAction";
import { EventCardLayout, EventRows, Status } from "@/components/EventRows";
import { Footer, Header } from "@/components/Layout";
import { StaticMarkdownEditor } from "@/components/Markdown";
import { TagFilterLink, TagGroup } from "@/components/TagFields";
import { MemberNavigation } from "@/components/Workspace";
import type { User } from "@/lib/api";
import { resources } from "@/lib/i18n";
import { Preferences } from "@/lib/locale";
import { Forum } from "@/pages/Account";
import { Directory } from "@/pages/Directory";
import { Landing } from "@/pages/Home";
import { Login, LoginAlert, LoginForm } from "@/pages/Login";
import { Policy } from "@/pages/Policy";
import { Settings, SettingsNavigation } from "@/pages/Settings";

const out = process.argv[2];
if (!out) throw Error("usage: bun scripts/documents.tsx OUTPUT_DIRECTORY");
const views: Record<string, unknown> = {};
const user: User = {
  id: "",
  username: "",
  displayName: "✶MWU_NAME",
  schoolKey: "",
  schoolNameEn: "",
  schoolNameZh: "",
  realName: "",
  complete: true,
  showSchool: false,
};
const slots: Record<string, string> = {};
function slot(expression: string) {
  const id = "MWUSLOT" + Object.keys(slots).length + "END";
  slots[id] = "[[" + expression + "]]";
  return id;
}
function fragment(name: string) {
  return slot('template "' + name + '" .');
}
for (const lang of ["en", "zh-CN"] as const)
  for (const theme of ["system", "light", "dark"] as const) {
    const client = new QueryClient();
    client.setQueryData(["/me"], { user: null });
    const t = resources[lang].translation;
    const templates: Record<string, string> = {};
    function build(name: string, component: ReactNode) {
      templates[name] = renderToStaticMarkup(
        <QueryClientProvider client={client}>
          <Preferences initialLanguage={lang} initialTheme={theme}>
            {component}
          </Preferences>
        </QueryClientProvider>,
      )
        .replace(/MWUSLOT\d+END/g, (id) => slots[id])
        .replaceAll(
          "✶MWU_NAME",
          '[[if .User.DisplayName]][[.User.DisplayName]][[else]][[T "navigation.setupProfile"]][[end]]',
        )
        .replaceAll("✶", "[[.Initial]]");
    }
    build("header", <Header destination="MWUDESTINATION" />);
    templates.header = templates.header.replaceAll(
      "/login?returnTo=MWUDESTINATION",
      "[[.LoginURL]]",
    );
    build("footer", <Footer socialLinks={fragment("links")} />);
    build("landing", <Landing calendar={fragment("calendar-frame")} />);
    build(
      "calendar-frame",
      <CalendarFrame grid={fragment("month-grid")} agenda={fragment("agenda")} />,
    );
    build(
      "login",
      <Login form={fragment("providers")} alert={fragment("login-alert")} search="" />,
    );
    client.setQueryData(
      ["/auth/providers"],
      [{ key: "MWUFIRSTSCHOOL", nameZh: "MWUSCHOOLNAME", nameEn: "MWUSCHOOLNAME" }],
    );
    build("school-form", <LoginForm search="?returnTo=%2FMWUDESTINATION" />);
    templates["school-form"] = templates["school-form"]
      .replaceAll("MWUFIRSTSCHOOL", "[[(index .Schools 0).Key]]")
      .replaceAll("MWUSCHOOLNAME", "[[.SchoolName (index .Schools 0)]]")
      .replaceAll("/MWUDESTINATION", "[[.ReturnTo]]");
    build(
      "markdown-editor",
      <StaticMarkdownEditor
        value={slot("with .Item") + slot(".Notes") + slot("end")}
        preview={fragment("notes-preview")}
      />,
    );
    build("alert-state", <LoginAlert code="invalid_login_state" />);
    build("alert-identity", <LoginAlert code="identity_verification_failed" />);
    build("alert-provider", <LoginAlert code="provider_unavailable" />);
    build("privacy", <Policy kind="privacy" />);
    build("terms", <Policy kind="terms" />);
    build("forum", <Forum />);
    for (const status of [400, 403, 404]) build("error-" + status, <ErrorPage status={status} />);
    build("error-service", <ErrorPage status={500} code={slot(".Status")} />);
    for (const [key, pathname] of Object.entries({
      home: "/",
      competition: "/competition",
      settings: "/settings",
      forum: "/forum",
    }))
      build("workspace-" + key, <MemberNavigation pathname={pathname} user={user} />);
    for (const section of ["profile", "security"] as const)
      build("settings-nav-" + section, <SettingsNavigation section={section} />);
    build("settings-preferences", <Settings section="preferences" />);
    build(
      "create-link",
      <ActionLink href="/competition/new" primary>
        {t.editor.create}
      </ActionLink>,
    );
    build("filter-group", <TagGroup title={slot(".Label")}>{fragment("filter-links")}</TagGroup>);
    for (const checked of [true, false]) {
      build(
        checked ? "filter-selected" : "filter-unselected",
        <TagFilterLink name={slot(".Label")} href={slot(".Href")} checked={checked} />,
      );
    }
    build("action-register", <DetailAction kind="register" href={slot(".Item.RegistrationURL")} />);
    build(
      "action-edit",
      <DetailAction kind="edit" href={`/competition/${slot(".Item.ID")}/edit`} />,
    );
    for (const kind of ["follow", "unfollow"] as const) {
      build(`action-${kind}-link`, <DetailAction kind={kind} href={slot(".FollowHref")} />);
    }
    for (const kind of ["follow", "unfollow", "withdraw", "republish"] as const) {
      build(`action-${kind}`, <DetailAction kind={kind} disabled />);
    }
    build("empty-events", <EventRows items={[]} />);
    for (const status of ["ongoing", "upcoming", "ended"] as const)
      build("status-" + status, <Status value={status} />);
    build(
      "event-card",
      <EventCardLayout
        href={"/competition/" + slot(".Item.ID")}
        title={slot(".Item.Title")}
        organizer={slot(".Item.Organizer")}
        status={fragment("status")}
        schedule={slot(".Schedule")}
      />,
    );
    build(
      "directory",
      <div data-island="directory">
        <Directory
          searchValue={slot(".Search")}
          slots={{
            action: fragment("directory-action"),
            hiddenFields: fragment("filter-inputs"),
            filters: fragment("filters"),
            results: fragment("event-list"),
            total: slot(".Total"),
            pagination: fragment("pagination"),
          }}
        />
      </div>,
    );
    const messages: Record<string, string> = {};
    for (const [group, body] of Object.entries<Record<string, string>>(t)) {
      for (const [key, value] of Object.entries(body)) messages[`${group}.${key}`] = value;
    }
    views[lang + "/" + theme] = { templates, messages };
    client.clear();
  }
await mkdir(out, { recursive: true });
const target = path.join(out, "views.json");
await writeFile(target + ".tmp", JSON.stringify(views));
await rename(target + ".tmp", target);
