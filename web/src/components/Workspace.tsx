import IconLayoutDashboard from "@tabler/icons-react/icons/IconLayoutDashboard";
import IconMessages from "@tabler/icons-react/icons/IconMessages";
import IconSettings from "@tabler/icons-react/icons/IconSettings";
import IconTrophy from "@tabler/icons-react/icons/IconTrophy";
import type { User } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { Brand } from "./common";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "./ui/sidebar";

const destinations = [
  { href: "/", label: "navigation.dashboard", icon: IconLayoutDashboard },
  { href: "/competition", label: "navigation.competitions", icon: IconTrophy },
  { href: "/forum", label: "navigation.forum", icon: IconMessages },
  { href: "/settings", label: "navigation.settings", icon: IconSettings },
] as const;

function WorkspaceLinks({ path, bottom = false }: { path: string; bottom?: boolean }) {
  const { t } = useLocale();
  return (
    <nav
      aria-label={t("navigation.navigation")}
      className={
        bottom
          ? "sticky inset-x-0 bottom-0 z-20 order-last border-t bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground md:hidden"
          : "px-2"
      }
    >
      <SidebarMenu className={bottom ? "grid grid-cols-4" : ""}>
        {destinations.map(({ href, label, icon: Icon }) => {
          const active = path === href || (href !== "/" && path.startsWith(`${href}/`));
          const name = t(label);
          return (
            <SidebarMenuItem key={href}>
              <SidebarMenuButton
                isActive={active}
                title={name}
                className={
                  bottom
                    ? "h-auto min-h-14 flex-col justify-center gap-1 px-1 text-xs"
                    : "group-data-[collapsible=icon]/sidebar:justify-center group-data-[collapsible=icon]/sidebar:px-1"
                }
                render={
                  <a href={href} aria-label={name} aria-current={active ? "page" : undefined} />
                }
              >
                <Icon aria-hidden="true" />
                <span
                  className={
                    bottom ? "text-center" : "group-data-[collapsible=icon]/sidebar:sr-only"
                  }
                >
                  {name}
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </nav>
  );
}

function MemberSidebar({ user, path }: { user: User; path: string }) {
  const { t } = useLocale();
  const { open } = useSidebar();
  const name = user.displayName || t("navigation.setupProfile");
  return (
    <Sidebar label={t("navigation.navigation")}>
      {open && (
        <SidebarHeader className="items-start">
          <Brand />
        </SidebarHeader>
      )}
      <SidebarContent>
        <WorkspaceLinks path={path} />
      </SidebarContent>
      <SidebarFooter className="border-t">
        <a
          href="/settings/profile"
          aria-label={name}
          title={name}
          className="flex min-w-0 items-center gap-2 p-1 text-sm"
        >
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center bg-sidebar-accent font-semibold"
          >
            {Array.from(name)[0]}
          </span>
          {open && <span className="truncate">{name}</span>}
        </a>
      </SidebarFooter>
    </Sidebar>
  );
}
export function MemberNavigation({ user, pathname }: { user: User; pathname: string }) {
  const { t } = useLocale();
  return (
    <SidebarProvider className="contents md:contents">
      <MemberSidebar user={user} path={pathname} />
      <div className="hidden px-5 pt-4 md:col-start-2 md:row-start-1 md:block lg:px-10">
        <SidebarTrigger label={t("navigation.sidebar")} />
      </div>
      <WorkspaceLinks bottom path={pathname} />
    </SidebarProvider>
  );
}
