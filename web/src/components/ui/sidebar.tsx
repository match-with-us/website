import IconLayoutSidebar from "@tabler/icons-react/icons/IconLayoutSidebar";
import * as React from "react";
import { Button } from "./button";

type SidebarContextProps = { open: boolean; toggle: () => void };

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }

  return context;
}

export function SidebarProvider({
  children,
  defaultOpen,
}: {
  children: React.ReactNode;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    // biome-ignore lint/suspicious/noDocumentCookie: The SSR shell needs this preference before first paint.
    document.cookie = `mwu_sidebar=${next ? "expanded" : "collapsed"}; Path=/; Max-Age=31536000; SameSite=Lax`;
  };
  return (
    <SidebarContext.Provider value={{ open, toggle }}>
      <div
        data-slot="sidebar-wrapper"
        className="flex min-h-dvh w-full flex-col bg-muted/35 [--sidebar-width:14rem] md:flex-row xl:[--sidebar-width:15rem]"
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

export function Sidebar({ children, label }: { children: React.ReactNode; label: string }) {
  const { open } = useSidebar();
  return (
    <aside
      id="workspace-sidebar"
      aria-label={label}
      data-slot="sidebar"
      data-state={open ? "expanded" : "collapsed"}
      data-collapsible={open ? undefined : "icon"}
      className="group/sidebar sticky top-0 hidden h-dvh w-(--sidebar-width) flex-col self-start border-r bg-sidebar text-sidebar-foreground transition-[width] motion-reduce:transition-none data-[collapsible=icon]:w-16 shrink-0 md:flex"
    >
      {children}
    </aside>
  );
}

export function SidebarTrigger({ label }: { label: string }) {
  const { open, toggle } = useSidebar();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      aria-controls="workspace-sidebar"
      aria-expanded={open}
      onClick={toggle}
    >
      <IconLayoutSidebar />
    </Button>
  );
}
