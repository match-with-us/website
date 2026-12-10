import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClientOnly, createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { useState } from "react";
import { Layout } from "@/components/Layout";
import { Preferences, useLocale } from "@/lib/locale";
import "@/styles/theme.css";
import "@/styles/fonts.css";
import "@/styles/typeset.css";
import "@/styles/site.css";
export const Route = createRootRoute({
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
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15000 } } }),
  );
  return (
    <ClientOnly
      fallback={
        <div className="shell-loading" aria-busy="true">
          Match with Us
        </div>
      }
    >
      <QueryClientProvider client={client}>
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
    <section className="page">
      <h1>404</h1>
      <p>{t("页面不存在。", "Page not found.")}</p>
      <a className="inline-link" href="/">
        {t("返回首页", "Return home")}
      </a>
    </section>
  );
}
