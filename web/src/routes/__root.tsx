import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useLocation,
  useMatches,
} from "@tanstack/react-router";
import { type ReactNode, useMemo, useState } from "react";
import headingZh from "@/assets/fonts/source-han-ui.woff2?url";
import { ErrorPage } from "@/components/common";
import { Footer, Header } from "@/components/Layout";
import { MemberNavigation } from "@/components/Workspace";
import { resourceKey } from "@/lib/api";
import { Preferences, useLocale } from "@/lib/locale";
import type { PageData } from "@/server/pages";
import themeUrl from "@/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
    links: [
      { rel: "stylesheet", href: themeUrl },
      { rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
    ],
  }),
  shellComponent: Document,
  component: App,
  errorComponent: () => (
    <main className="p-8">
      <a href="/">Match with Us</a> · 503
    </main>
  ),
});

function usePageData() {
  return useMatches({ select: (matches) => matches.at(-1)?.loaderData as PageData | undefined });
}
function Document({ children }: { children: ReactNode }) {
  const data = usePageData();
  return (
    <html
      lang={data?.language ?? "en"}
      data-theme={data?.theme}
      className={data?.theme === "dark" ? "dark" : undefined}
      suppressHydrationWarning
    >
      <head>
        <HeadContent />
        {data?.language === "zh-CN" && (
          <link
            rel="preload"
            as="font"
            href={headingZh}
            type="font/woff2"
            crossOrigin="anonymous"
          />
        )}
        <script>{`if(document.documentElement.dataset.theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")`}</script>
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function App() {
  const data = usePageData();
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1 } } }),
  );
  const initial = useMemo(() => {
    const cache = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    for (const [path, value] of Object.entries(data?.resources ?? {}))
      cache.setQueryData([resourceKey(path)], value);
    return dehydrate(cache);
  }, [data]);
  if (!data) return <Outlet />;
  return (
    <QueryClientProvider client={client}>
      <HydrationBoundary state={initial}>
        <Preferences initialLanguage={data.language} initialTheme={data.theme}>
          <Layout data={data} />
        </Preferences>
      </HydrationBoundary>
    </QueryClientProvider>
  );
}

function Layout({ data }: { data: PageData }) {
  const { pathname, searchStr } = useLocation();
  const { t } = useLocale();
  const { user } = data.resources["/viewer"];
  const content = data.status === 200 ? <Outlet /> : <ErrorPage status={data.status} />;
  if (pathname === "/login" || pathname === "/connect") return <main id="main">{content}</main>;
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-background focus:p-3"
      >
        {t("navigation.skip")}
      </a>
      {user && pathname !== "/" ? (
        <MemberNavigation user={user} collapsed={data.collapsed}>
          {content}
        </MemberNavigation>
      ) : (
        <div className="flex min-h-dvh flex-col">
          <Header
            destination={pathname === "/" ? "/dashboard" : pathname + searchStr}
            canSignIn={data.canSignIn}
            signedIn={!!user}
          />
          <main className="min-w-0 flex-1" id="main">
            {content}
          </main>
          <Footer socialLinks={data.socialLinks} />
        </div>
      )}
    </>
  );
}
