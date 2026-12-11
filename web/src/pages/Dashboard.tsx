import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import { useSyncExternalStore } from "react";
import { Calendar } from "@/components/Calendar";
import { ErrorNotice, Loading, Page, PageTitle } from "@/components/common";
import { EventRows } from "@/components/EventRows";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCompetitionPage } from "@/lib/api";
import { useLocale } from "@/lib/locale";

const viewport = "(min-width: 64rem)";
function subscribeToViewport(update: () => void) {
  const media = matchMedia(viewport);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
function DashboardColumn({ scope }: { scope: "global" | "personal" }) {
  const { t } = useLocale();
  const data = useCompetitionPage(`/competitions?scope=${scope}`);
  return (
    <section className="min-w-0 space-y-5 pt-4">
      <h2>{scope === "global" ? t("home.global") : t("home.following")}</h2>
      <Calendar scope={scope} />
      {data.error ? (
        <ErrorNotice error={data.error} />
      ) : data.data ? (
        <EventRows items={data.data.items} />
      ) : (
        <Loading />
      )}
      <a
        className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
        href={`/competition${scope === "personal" ? "?scope=personal" : ""}`}
      >
        {t("home.viewDirectory")}
        <IconArrowRight size={16} />
      </a>
    </section>
  );
}
export default function Dashboard() {
  const { t } = useLocale();
  const largeScreen = useSyncExternalStore(
    subscribeToViewport,
    () => matchMedia(viewport).matches,
    () => false,
  );
  return (
    <Page>
      <PageTitle title={t("home.dashboard")} description={t("home.dashboardDescription")} />
      {largeScreen ? (
        <div className="grid grid-cols-2 gap-8">
          <DashboardColumn scope="personal" />
          <DashboardColumn scope="global" />
        </div>
      ) : (
        <Tabs defaultValue="personal">
          <TabsList aria-label={t("home.scope")}>
            <TabsTrigger value="personal">{t("home.followingTab")}</TabsTrigger>
            <TabsTrigger value="global">{t("home.globalTab")}</TabsTrigger>
          </TabsList>
          <TabsContent value="personal">
            <DashboardColumn scope="personal" />
          </TabsContent>
          <TabsContent value="global">
            <DashboardColumn scope="global" />
          </TabsContent>
        </Tabs>
      )}
    </Page>
  );
}
