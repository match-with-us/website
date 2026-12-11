import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ClientOnly,
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { Page } from "@/components/common";
import { Layout } from "@/components/Layout";
import { Preferences, useLocale } from "@/lib/locale";
import "@/styles/theme.css";
import "@/styles/fonts.css";
import "@/styles/typeset.css";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Match with Us" },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  ),
  component: Root,
  notFoundComponent: NotFound,
});
function Root() {
  const { queryClient } = Route.useRouteContext();
  return (
    <ClientOnly
      fallback={
        <div
          className="grid min-h-[65svh] place-items-center font-serif text-xl text-muted-foreground"
          aria-busy="true"
        >
          Match with Us
        </div>
      }
    >
      <QueryClientProvider client={queryClient}>
        <Preferences>
          <Layout>
            <Outlet />
          </Layout>
        </Preferences>
      </QueryClientProvider>
    </ClientOnly>
  );
}
function NotFound() {
  const { t } = useLocale();
  return (
    <Page>
      <h1>404</h1>
      <p>{t("common.notFound")}</p>
      <a
        className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
        href="/"
      >
        {t("common.returnHome")}
      </a>
    </Page>
  );
}
