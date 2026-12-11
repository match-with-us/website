import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconBookmark from "@tabler/icons-react/icons/IconBookmark";
import IconCalendarEvent from "@tabler/icons-react/icons/IconCalendarEvent";
import IconFilter from "@tabler/icons-react/icons/IconFilter";
import { lazy, Suspense } from "react";
import { ActionLink, ErrorNotice, Loading } from "@/components/common";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useMe } from "@/lib/api";
import { useLocale } from "@/lib/locale";

const Dashboard = lazy(() => import("./Dashboard"));
const Calendar = lazy(() =>
  import("@/components/Calendar").then((module) => ({ default: module.Calendar })),
);

function Landing() {
  const { t } = useLocale();
  return (
    <>
      <section className="border-b bg-muted/25">
        <div className="mx-auto max-w-7xl px-5 lg:px-10 grid items-center gap-10 py-12 md:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.8fr)] md:py-20">
          <div className="space-y-6">
            <h1 className="font-serif text-5xl leading-none tracking-tight sm:text-6xl xl:text-7xl">
              {t("home.titleFirst")}
              <br />
              <em className="text-primary not-italic">{t("home.titleLast")}</em>
            </h1>
            <p className="max-w-prose text-lg text-muted-foreground">{t("home.introduction")}</p>
            <div className="flex flex-wrap gap-3">
              <ActionLink href="/login" primary>
                {t("account.signIn")}
                <IconArrowRight />
              </ActionLink>
              <ActionLink href="/competition">
                {t("account.browseCompetitions")}
                <IconArrowRight size={16} />
              </ActionLink>
            </div>
          </div>
          <div className="mx-auto w-full max-w-sm">
            <Suspense
              fallback={
                <div className="min-h-96" aria-busy="true">
                  <Loading />
                </div>
              }
            >
              <Calendar />
            </Suspense>
          </div>
        </div>
      </section>
      <section
        id="problem"
        className="mx-auto max-w-7xl px-5 lg:px-10 grid gap-6 py-14 md:grid-cols-2 md:py-20"
      >
        <header>
          <h2>{t("home.problemTitle")}</h2>
        </header>
        <p>{t("home.problemBody")}</p>
      </section>
      <section id="solution" className="border-y bg-muted/35">
        <div className="mx-auto max-w-7xl px-5 lg:px-10 py-14 md:py-20">
          <h2>{t("home.solutionTitle")}</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {(
              [
                [IconFilter, t("home.exploreTitle"), t("home.exploreBody")],
                [IconCalendarEvent, t("home.compareTitle"), t("home.compareBody")],
                [IconBookmark, t("home.followTitle"), t("home.followBody")],
              ] as const
            ).map(([Icon, title, body]) => (
              <article className="space-y-3 border-t pt-5 [&>p]:text-muted-foreground" key={title}>
                <Icon className="text-primary" size={24} stroke={1.5} />
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section
        className="mx-auto max-w-7xl px-5 lg:px-10 grid gap-6 py-14 md:grid-cols-[1fr_2fr] md:py-20"
        id="faq"
      >
        <h2>{t("home.faqTitle")}</h2>
        <Accordion>
          {[
            [t("home.browseQuestion"), t("home.browseAnswer")],
            [t("home.publishQuestion"), t("home.publishAnswer")],
            [t("home.registerQuestion"), t("home.registerAnswer")],
          ].map(([q, a]) => (
            <AccordionItem key={q}>
              <AccordionTrigger>{q}</AccordionTrigger>
              <AccordionContent>{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </>
  );
}
export function Home() {
  const me = useMe();
  return me.isPending ? (
    <Loading />
  ) : me.error ? (
    <ErrorNotice error={me.error} />
  ) : me.data?.user ? (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  ) : (
    <Landing />
  );
}
