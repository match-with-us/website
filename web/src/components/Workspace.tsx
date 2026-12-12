import IconAdjustmentsHorizontal from "@tabler/icons-react/icons/IconAdjustmentsHorizontal";
import IconArticle from "@tabler/icons-react/icons/IconArticle";
import IconBookmark from "@tabler/icons-react/icons/IconBookmark";
import IconLayoutGrid from "@tabler/icons-react/icons/IconLayoutGrid";
import IconLogout from "@tabler/icons-react/icons/IconLogout";
import IconMessages from "@tabler/icons-react/icons/IconMessages";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { cn } from "cn";
import type { ReactNode } from "react";
import { api, useMe, type Viewer } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { AppLink, Brand, ErrorNotice } from "./common";
import { PreferenceControls } from "./PreferencesControls";
import { Button, buttonVariants } from "./ui/button";
import { Sidebar, SidebarProvider, SidebarTrigger } from "./ui/sidebar";

const destinations = {
  dashboard: {
    href: "/dashboard",
    label: "navigation.dashboard",
    mobile: "navigation.agenda",
    icon: IconLayoutGrid,
  },
  global: {
    href: "/competition",
    label: "navigation.competitions",
    mobile: "navigation.exploreLinks",
    icon: IconSearch,
  },
  personal: {
    href: "/competition?scope=personal",
    label: "home.following",
    mobile: "home.following",
    icon: IconBookmark,
  },
  authored: {
    href: "/competition?scope=authored",
    label: "account.publications",
    mobile: "navigation.publications",
    icon: IconArticle,
  },
  settings: {
    href: "/settings/profile",
    label: "navigation.settings",
    mobile: "navigation.settings",
    icon: IconAdjustmentsHorizontal,
  },
} as const;

function currentDestination(path: string, search: string) {
  if (path === "/dashboard") return destinations.dashboard;
  if (path.startsWith("/settings/")) return destinations.settings;
  if (path.startsWith("/competition")) {
    const scope = new URLSearchParams(search).get("scope");
    return scope === "personal" || scope === "authored" ? destinations[scope] : destinations.global;
  }
}

function WorkspaceLinks({
  active,
  bottom = false,
}: {
  active: ReturnType<typeof currentDestination>;
  bottom?: boolean;
}) {
  const { t } = useLocale();
  return (
    <nav
      aria-label={t("navigation.navigation")}
      className={
        bottom
          ? "sticky inset-x-0 bottom-0 z-20 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground md:hidden"
          : "px-3"
      }
    >
      <ul className={bottom ? "grid grid-cols-5" : "grid gap-1.5"}>
        {Object.values(destinations).map(({ href, label, mobile, icon: Icon }) => {
          const current = active?.href === href;
          const name = t(label);
          return (
            <li
              key={href}
              className={
                !bottom && label === "navigation.settings" ? "mt-4 border-t pt-4" : undefined
              }
            >
              <AppLink
                href={href}
                aria-current={current ? "page" : undefined}
                aria-label={name}
                title={name}
                className={cn(
                  "flex items-center text-sm hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:font-medium aria-[current=page]:text-link",
                  bottom
                    ? "h-16 flex-col justify-center gap-1 text-[0.6875rem] min-[390px]:text-xs [&_svg]:size-5"
                    : "h-11 gap-3 px-3 group-data-[collapsible=icon]/sidebar:justify-center group-data-[collapsible=icon]/sidebar:px-2 aria-[current=page]:bg-primary/10 [&_svg]:size-4.5",
                )}
              >
                <Icon aria-hidden="true" stroke={1.6} />
                <span
                  className={
                    bottom ? "text-center" : "group-data-[collapsible=icon]/sidebar:sr-only"
                  }
                >
                  {bottom ? t(mobile) : name}
                </span>
              </AppLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MemberNavigation({
  user,
  collapsed,
  children,
}: {
  user: Viewer;
  collapsed: boolean;
  children: ReactNode;
}) {
  const { t } = useLocale();
  const { pathname, searchStr } = useLocation();
  const viewer = useMe().data?.user ?? user;
  const active = currentDestination(pathname, searchStr);
  const fallback = pathname === "/forum" ? "navigation.forum" : "navigation.navigation";
  const name = viewer.displayName || t("navigation.setupProfile");
  const logout = useMutation({
    mutationFn: () => api("/auth/logout", "POST", undefined, { "X-Match-User": viewer.id }),
    onSuccess: () => location.replace("/"),
  });
  const signOut = (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      aria-label={t("account.signOut")}
      title={t("account.signOut")}
      onClick={() => logout.mutate()}
      disabled={logout.isPending}
    >
      <IconLogout className="size-4.5" stroke={1.6} />
    </Button>
  );
  const showPublish =
    viewer.complete && !pathname.startsWith("/competition/new") && !pathname.includes("/edit");
  return (
    <SidebarProvider defaultOpen={!collapsed}>
      <Sidebar label={t("navigation.navigation")}>
        <div className="flex h-19 items-center justify-center">
          <Brand compact />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto pt-6">
          <WorkspaceLinks active={active} />
          <AppLink
            href="/forum"
            className="mx-3 mt-auto mb-2 flex items-center gap-2 px-2 py-2 text-sm text-muted-foreground hover:text-foreground"
            title={t("navigation.forum")}
            aria-label={t("navigation.forum")}
          >
            <IconMessages size={18} stroke={1.6} aria-hidden="true" />
            <span className="group-data-[collapsible=icon]/sidebar:hidden">
              {t("navigation.forum")} · {t("navigation.comingSoon")}
            </span>
          </AppLink>
        </div>
        <div className="mx-3 flex items-center justify-between gap-2 border-t py-5 group-data-[collapsible=icon]/sidebar:flex-col">
          <AppLink
            href="/settings/profile"
            aria-label={name}
            title={name}
            className="flex min-w-0 items-center gap-3 text-sm"
          >
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center bg-sidebar-accent font-content font-semibold"
            >
              {Array.from(name)[0]}
            </span>
            <span className="min-w-0 font-content group-data-[collapsible=icon]/sidebar:hidden">
              <span className="block truncate">{name}</span>
              {viewer.username && (
                <span className="block truncate text-xs text-muted-foreground">
                  @{viewer.username}
                </span>
              )}
            </span>
          </AppLink>
          {signOut}
        </div>
      </Sidebar>
      <div className="min-w-0 flex-1">
        <header className="flex min-h-16 items-center justify-between gap-2 border-b px-4 sm:px-5 md:min-h-19 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <div className="md:hidden">
              <Brand compact />
            </div>
            <div className="hidden md:block">
              <SidebarTrigger label={t("navigation.sidebar")} />
            </div>
            <span className="hidden truncate md:inline">{t(active?.label ?? fallback)}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <PreferenceControls />
            </div>
            {showPublish && (
              <AppLink
                href="/competition/new"
                className={buttonVariants({
                  className: "gap-1.5 px-3 tracking-normal normal-case sm:px-5 sm:text-sm",
                })}
              >
                <IconPlus aria-hidden="true" className="size-4.5" />
                {t("editor.publish")}
              </AppLink>
            )}
            <div className="md:hidden">{signOut}</div>
          </div>
        </header>
        <main id="main">
          {logout.error && <ErrorNotice error={logout.error} />}
          {children}
        </main>
      </div>
      <WorkspaceLinks bottom active={active} />
    </SidebarProvider>
  );
}
