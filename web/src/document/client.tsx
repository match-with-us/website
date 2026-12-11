import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { api, type CalendarEvent, resourceKey, type User } from "@/lib/api";
import { Preferences } from "@/lib/locale";

interface InitialState {
  resources: Record<string, unknown>;
  id?: string;
}
const seed = JSON.parse(
  document.querySelector("#document-state")?.textContent ?? '{"resources":{"/me":{"user":null}}}',
) as InitialState;
const client = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000 } } });
for (const [path, data] of Object.entries(seed.resources))
  client.setQueryData([resourceKey(path)], data);
const user = (seed.resources["/me"] as { user: User | null }).user;
const root = document.documentElement;
const language = root.lang === "zh-CN" ? "zh-CN" : "en";
const theme =
  root.dataset.theme === "dark" || root.dataset.theme === "light" ? root.dataset.theme : "system";
const components = {
  async theme() {
    const { ThemeToggle } = await import("@/components/PreferencesControls");
    return <ThemeToggle />;
  },
  async language() {
    const { LanguageSelector } = await import("@/components/PreferencesControls");
    return <LanguageSelector />;
  },
  async calendar() {
    const { Calendar } = await import("@/components/Calendar");
    return <Calendar />;
  },
  async faq() {
    const { FAQ } = await import("@/pages/Home");
    return <FAQ />;
  },
  async "login-form"() {
    const { LoginForm } = await import("@/pages/Login");
    return <LoginForm />;
  },
  async workspace() {
    const { MemberNavigation } = await import("@/components/Workspace");
    return user && <MemberNavigation user={user} pathname={location.pathname} />;
  },
  async directory() {
    const { Directory } = await import("@/pages/Directory");
    return <Directory />;
  },
  async "competition-status"() {
    const { DetailStatus } = await import("@/pages/Detail");
    if (!seed.id) throw Error("Missing competition ID");
    return <DetailStatus id={seed.id} />;
  },
  async detail() {
    const { Detail } = await import("@/pages/Detail");
    if (!seed.id) throw Error("Missing competition ID");
    return <Detail id={seed.id} />;
  },
  async editor() {
    const { CompetitionForm } = await import("@/pages/CompetitionForm");
    return <CompetitionForm id={seed.id} />;
  },
  async dashboard() {
    const { default: Dashboard } = await import("@/pages/Dashboard");
    return <Dashboard />;
  },
  async settings(node: HTMLElement) {
    const { Settings } = await import("@/pages/Settings");
    return <Settings section={node.dataset.section as "profile" | "security" | "preferences"} />;
  },
};
async function start() {
  if (!user && location.pathname === "/" && root.dataset.today) {
    const path = "/calendar?month=" + root.dataset.today.slice(0, 7) + "&scope=global";
    void client.prefetchQuery({
      queryKey: [resourceKey(path)],
      queryFn: () => api<CalendarEvent[]>(path),
    });
  }
  for (const node of document.querySelectorAll<HTMLElement>("[data-island]")) {
    if (node.parentElement?.closest("[data-island]")) continue;
    const name = node.dataset.island as keyof typeof components;
    void components[name](node)
      .then((widget) => {
        createRoot(node).render(
          <QueryClientProvider client={client}>
            <Preferences initialLanguage={language} initialTheme={theme}>
              {widget}
            </Preferences>
          </QueryClientProvider>,
        );
      })
      .catch((error) => console.error("Cannot enhance document region", name, error));
  }
}
void start();
