import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconAtom from "@tabler/icons-react/icons/IconAtom";
import IconBooks from "@tabler/icons-react/icons/IconBooks";
import IconCircuitCell from "@tabler/icons-react/icons/IconCircuitCell";
import IconRocket from "@tabler/icons-react/icons/IconRocket";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import { useNavigate } from "@tanstack/react-router";
import { Calendar, useCalendar } from "@/components/Calendar";
import { AppLink, ErrorNotice, Eyebrow, Loading } from "@/components/common";
import { EventRows } from "@/components/EventRows";
import { Button, buttonVariants } from "@/components/ui/button";
import { loginHref, useCompetitionPage } from "@/lib/api";
import { useLocale } from "@/lib/locale";

const section = "mx-auto max-w-7xl px-5 lg:px-10";
const questions = ["browse", "register", "time", "publish", "privacy"] as const;
const formats = [
  ["academic", IconBooks],
  ["research", IconAtom],
  ["maker", IconCircuitCell],
  ["entrepreneurship", IconRocket],
] as const;

function Search() {
  const { t } = useLocale();
  const navigate = useNavigate();
  return (
    <search className="mt-5 max-w-lg md:mt-7">
      <form
        method="get"
        action="/competition"
        className="flex items-center gap-2 border border-input bg-background p-1.5 pl-3 shadow-sm focus-within:ring-2 focus-within:ring-ring sm:gap-3 sm:p-2 sm:pl-5"
        onSubmit={(event) => {
          event.preventDefault();
          const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
          void navigate({
            href: q ? `/competition?${new URLSearchParams({ q })}` : "/competition",
          });
        }}
      >
        <IconSearch
          size={21}
          stroke={1.6}
          aria-hidden="true"
          className="shrink-0 text-muted-foreground"
        />
        <input
          type="search"
          name="q"
          aria-label={t("directory.searchLabel")}
          enterKeyHint="search"
          placeholder={t("home.placeholder")}
          className="h-10 min-w-0 flex-1 text-base outline-none placeholder:text-sm placeholder:text-muted-foreground"
        />
        <Button
          type="submit"
          className="gap-2 px-3.5 text-sm tracking-normal normal-case md:h-11 md:px-5"
        >
          {t("directory.search")}{" "}
          <IconArrowRight className="hidden size-4 lg:block" aria-hidden="true" />
        </Button>
      </form>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs min-[360px]:gap-x-4 sm:text-sm lg:gap-x-5">
        <span className="hidden text-muted-foreground min-[360px]:inline">
          {t("home.bySubject")}
        </span>
        {(["math", "cs", "design"] as const).map((key) => (
          <AppLink
            key={key}
            href={`/competition?discipline=${key}`}
            className="py-1.5 font-medium hover:text-link hover:underline"
          >
            {t(`home.${key}`)}
          </AppLink>
        ))}
        <AppLink
          href="/competition"
          className="inline-flex items-center gap-1 py-1.5 font-semibold hover:text-link hover:underline"
        >
          {t("home.more")} <IconArrowUpRight size={14} aria-hidden="true" />
        </AppLink>
      </div>
    </search>
  );
}

function Star({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="7"
    >
      <path d="M32 0v64 M0 32h64 M9 9l46 46 M9 55 55 9" />
    </svg>
  );
}

function Hero({ today, canSignIn }: { today: string; canSignIn: boolean }) {
  const { t, lang } = useLocale();
  const calendar = useCalendar(today);
  return (
    <section className="hero-paper relative isolate overflow-hidden border-b">
      <div
        className={`${section} grid grid-cols-1 items-center gap-4 pt-7 pb-6 sm:gap-10 sm:py-14 md:grid-cols-2 md:gap-5 lg:py-17 xl:gap-24`}
      >
        <div className="relative z-10 min-w-0">
          <div className="mb-5 hidden sm:block">
            <Eyebrow>{t("home.label")}</Eyebrow>
          </div>
          <h1
            className={`text-[2.5rem] leading-[1.14] min-[360px]:text-[2.75rem] sm:text-6xl md:text-5xl lg:text-6xl ${lang === "en" ? "tracking-tight xl:text-[4.25rem]" : "xl:text-7xl"}`}
          >
            {t("home.titleFirst")}
            <br />
            <span className="text-primary dark:text-sidebar-primary">{t("home.titleLast")}</span>
          </h1>
          <p className="mt-3 max-w-md text-sm text-muted-foreground sm:mt-5 sm:text-lg">
            {canSignIn ? t("home.introduction") : t("home.guestIntroduction")}
          </p>
          <Search />
        </div>
        <div className="relative isolate mx-auto w-full max-w-[26rem]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -top-3 -right-1/5 aspect-square w-2/3 rounded-full bg-linear-to-br from-orange-400 to-orange-600 sm:-right-1/6 sm:w-11/12 dark:from-amber-600 dark:to-orange-800" />
            <div className="absolute top-1/5 -left-1/5 h-3/5 w-[150%] -rotate-[32deg] rounded-[100%] border border-primary/90 before:absolute before:inset-x-[7%] before:inset-y-[-5%] before:rounded-[100%] before:border before:border-primary/50" />
            <Star className="absolute top-[5%] right-[106%] hidden size-11 -rotate-12 text-primary lg:block xl:size-15 dark:text-sidebar-primary" />
          </div>
          <Calendar calendar={calendar} />
        </div>
      </div>
    </section>
  );
}

function Recent() {
  const { t } = useLocale();
  const recent = useCompetitionPage("/competitions?scope=global", "dashboard");
  const empty = recent.data?.items.length === 0;
  return (
    <section id="problem" className={`${section} py-7 md:py-12`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 md:mb-6">
        <h2 className="sm:text-3xl lg:text-4xl">{empty ? t("home.discover") : t("home.recent")}</h2>
        <AppLink
          href="/competition"
          className="inline-flex items-center gap-2 py-2 text-sm text-link hover:underline"
        >
          {t("home.all")}
          <IconArrowRight size={18} aria-hidden="true" />
        </AppLink>
      </div>
      {empty ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          {formats.map(([key, Icon]) => (
            <AppLink
              key={key}
              href={`/competition?type=${key}`}
              className="group relative flex min-w-0 flex-col items-start gap-5 border border-border bg-muted/40 p-4 hover:border-foreground hover:bg-card hover:shadow-offset md:p-6"
            >
              <Icon className="size-8 text-link" aria-hidden="true" stroke={1.35} />
              <span className="max-w-full break-words font-serif font-semibold max-sm:text-sm sm:text-xl">
                {t(`home.${key}`)}
              </span>
              <IconArrowUpRight
                aria-hidden="true"
                className="absolute top-4 right-4 size-5 group-hover:text-link md:top-6 md:right-6"
              />
            </AppLink>
          ))}
        </div>
      ) : recent.data ? (
        <EventRows items={recent.data.items.slice(0, 4)} />
      ) : recent.error ? (
        <ErrorNotice error={recent.error} />
      ) : (
        <Loading />
      )}
    </section>
  );
}

function Guide() {
  const { t } = useLocale();
  return (
    <section id="solution" className="border-y bg-muted/50">
      <div className={`${section} grid gap-7 py-12 md:grid-cols-[4fr_5fr] md:gap-14 md:py-20`}>
        <div>
          <Eyebrow>{t("home.guide")}</Eyebrow>
          <h2 className="mt-4 max-w-md text-3xl leading-tight sm:text-4xl lg:text-5xl">
            {t("home.solutionTitle")}
          </h2>
        </div>
        <ol className="divide-y">
          {(["explore", "compare", "follow"] as const).map((key, i) => (
            <li className="flex items-start gap-4 py-5 first:pt-0 last:pb-0 sm:gap-7" key={key}>
              <span
                aria-hidden="true"
                className="font-serif text-xl font-semibold tabular-nums text-link"
              >
                0{i + 1}
              </span>
              <div className="space-y-2">
                <h3>{t(`home.${key}Title`)}</h3>
                <p className="max-w-prose text-muted-foreground">{t(`home.${key}Body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function FAQ() {
  const { t } = useLocale();
  return (
    <section
      id="faq"
      className={`${section} grid items-start gap-6 py-12 md:grid-cols-[4fr_5fr] md:gap-14 md:py-20`}
    >
      <h2 className="text-3xl sm:text-4xl">{t("home.faqTitle")}</h2>
      <div className="divide-y border-y">
        {questions.map((key) => (
          <details key={key} className="group">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-5 py-5 font-serif text-lg font-semibold hover:text-link">
              {t(`home.${key}Question`)}
              <span
                aria-hidden="true"
                className="text-xl leading-6 text-link after:content-['+'] group-open:after:content-['−']"
              />
            </summary>
            <p className="max-w-prose pb-5 text-muted-foreground">{t(`home.${key}Answer`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Invitation() {
  const { t } = useLocale();
  return (
    <div className={`${section} pb-12 md:pb-20`}>
      <section className="relative isolate flex flex-wrap items-center justify-between gap-6 overflow-hidden bg-foreground p-6 text-background sm:p-10 lg:py-14 lg:pr-15 lg:pl-40">
        <Star className="absolute top-1/2 -left-20 -z-10 hidden size-52 -translate-y-1/2 -rotate-12 text-sidebar-primary lg:block" />
        <div className="max-w-xl space-y-3">
          <h2 className="text-2xl sm:text-3xl">{t("home.shareTitle")}</h2>
          <p className="text-background/85">{t("home.shareBody")}</p>
        </div>
        <AppLink
          href={loginHref("/competition/new")}
          className={buttonVariants({
            size: "lg",
            className: "gap-2 px-5 text-sm tracking-normal normal-case",
          })}
        >
          {t("home.shareAction")}
          <IconArrowRight aria-hidden="true" className="size-4" />
        </AppLink>
      </section>
    </div>
  );
}

export function Landing({ today, canSignIn }: { today: string; canSignIn: boolean }) {
  return (
    <>
      <Hero today={today} canSignIn={canSignIn} />
      <Recent />
      <Guide />
      <FAQ />
      {canSignIn && <Invitation />}
    </>
  );
}
