import IconLayoutDashboard from "@tabler/icons-react/icons/IconLayoutDashboard";
import IconMessages from "@tabler/icons-react/icons/IconMessages";
import IconShield from "@tabler/icons-react/icons/IconShield";
import IconTrophy from "@tabler/icons-react/icons/IconTrophy";
import IconUser from "@tabler/icons-react/icons/IconUser";
import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { User } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { Brand } from "./common";
import { PreferencesControls } from "./PreferencesControls";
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

function Navigation({ user }: { user: User }) {
  const { t } = useLocale();
  const { setOpenMobile } = useSidebar();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const nav = [
    ["/", t("navigation.dashboard"), IconLayoutDashboard],
    ["/competition", t("navigation.competitions"), IconTrophy],
    ["/forum", t("navigation.forum"), IconMessages],
    ["/profile", t("navigation.profile"), IconUser],
    ["/setting", t("navigation.security"), IconShield],
  ] as const;
  return (
    <Sidebar label={t("navigation.navigation")} closeLabel={t("navigation.closeMenu")}>
      <SidebarHeader className="p-4">
        <Brand />
      </SidebarHeader>
      <SidebarContent>
        <nav className="px-2" aria-label={t("navigation.navigation")}>
          <SidebarMenu>
            {nav.map(([to, label, Icon]) => {
              const active = path === to || (to !== "/" && path.startsWith(`${to}/`));
              return (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton
                    isActive={active}
                    render={<Link to={to} aria-current={active ? "page" : undefined} />}
                    onClick={() => setOpenMobile(false)}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </nav>
      </SidebarContent>
      <SidebarFooter className="flex-row items-center justify-between gap-2 border-t p-4">
        <Link
          className="min-w-0 truncate text-sm"
          to="/profile"
          onClick={() => setOpenMobile(false)}
        >
          {user.displayName || t("navigation.setupProfile")}
        </Link>
        <PreferencesControls />
      </SidebarFooter>
    </Sidebar>
  );
}
export default function Workspace({ user, children }: { user: User; children: ReactNode }) {
  const { t } = useLocale();
  return (
    <SidebarProvider>
      <Navigation user={user} />
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b px-5 py-3 md:hidden">
          <Brand />
          <SidebarTrigger label={t("navigation.toggleMenu")} />
        </header>
        {children}
      </div>
    </SidebarProvider>
  );
}
