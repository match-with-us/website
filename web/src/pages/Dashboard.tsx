import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import { useLayoutEffect, useRef, useState } from "react";
import { Calendar, useCalendarSelection } from "@/components/Calendar";
import { ErrorNotice, Loading, Page, PageTitle } from "@/components/common";
import { EventRows } from "@/components/EventRows";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCompetitionPage } from "@/lib/api";
import { useLocale } from "@/lib/locale";

function DashboardColumn({
  scope,
  selection,
}: {
  scope: "global" | "personal";
  selection: ReturnType<typeof useCalendarSelection>;
}) {
  const { t } = useLocale();
  const data = useCompetitionPage(`/competitions?scope=${scope}`);
  return (
    <section className="min-w-0 space-y-5 pt-4">
      <h2>{scope === "global" ? t("home.global") : t("home.following")}</h2>
      <Calendar scope={scope} selection={selection} />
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
  const personal = useCalendarSelection();
  const global = useCalendarSelection();
  const grid = useRef<HTMLDivElement>(null);
  const [twoColumns, setTwoColumns] = useState(false);
  const [active, setActive] = useState("personal");
  useLayoutEffect(() => {
    const node = grid.current;
    if (!node) return;
    // Read the responsive grid tracks so a sidebar toggle also switches navigation.
    const measure = () => {
      setTwoColumns(getComputedStyle(node).gridTemplateColumns.split(" ").length > 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <Page className="@container/dashboard">
      <PageTitle title={t("home.dashboard")} description={t("home.dashboardDescription")} />
      <div ref={grid} className="grid grid-cols-1 gap-8 @4xl/dashboard:grid-cols-2">
        {twoColumns ? (
          <>
            <DashboardColumn scope="personal" selection={personal} />
            <DashboardColumn scope="global" selection={global} />
          </>
        ) : (
          <Tabs className="col-span-full" value={active} onValueChange={setActive}>
            <TabsList aria-label={t("home.scope")}>
              <TabsTrigger value="personal">{t("home.followingTab")}</TabsTrigger>
              <TabsTrigger value="global">{t("home.globalTab")}</TabsTrigger>
            </TabsList>
            <TabsContent value="personal">
              <DashboardColumn scope="personal" selection={personal} />
            </TabsContent>
            <TabsContent value="global">
              <DashboardColumn scope="global" selection={global} />
            </TabsContent>
          </Tabs>
        )}
      </div>
    </Page>
  );
}
