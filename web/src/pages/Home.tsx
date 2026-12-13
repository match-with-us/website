import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconArrowUpRight from "@tabler/icons-react/icons/IconArrowUpRight";
import IconCalendarWeek from "@tabler/icons-react/icons/IconCalendarWeek";
import IconChalkboard from "@tabler/icons-react/icons/IconChalkboard";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import IconSpeakerphone from "@tabler/icons-react/icons/IconSpeakerphone";
import IconUsers from "@tabler/icons-react/icons/IconUsers";
import { useNavigate } from "@tanstack/react-router";
import { Suspense, useState } from "react";
import { Calendar, useCalendar } from "@/components/Calendar";
import { AppLink, ErrorNotice, Eyebrow, Loading } from "@/components/common";
import { EventRows } from "@/components/EventRows";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { loginHref, useCompetitionPage } from "@/lib/api";
import { useLocale } from "@/lib/locale";

const section = "mx-auto max-w-7xl px-5 lg:px-10";
const questions = [
  "browse",
  "register",
  "time",
  "publish",
  "import",
  "hashtags",
  "privacy",
] as const;
type Access = { canSignIn: boolean; signedIn: boolean };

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
          className="group gap-2 px-3.5 text-sm tracking-normal normal-case md:h-11 md:px-5"
        >
          {t("directory.search")}{" "}
          <IconArrowRight
            className="hidden size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1 lg:block"
            aria-hidden="true"
          />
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

function PaperPlane({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 180 146"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path
        d="M2 134c30 13 77-20 58-37s-40 28-2 24q32-4 56-59"
        strokeDasharray="5 6"
        strokeLinecap="round"
      />
      <g className="motion-safe:animate-in motion-safe:slide-in-from-bottom-4 motion-safe:slide-in-from-left-5 motion-safe:duration-700">
        <path d="m72 28 100-20-37 79-20-27-15 10 3-22Z" className="fill-amber-300" />
        <path d="M72 28 172 8 103 48Z" className="fill-background" />
        <path d="m100 70 8-19 64-43-57 52Z" fill="currentColor" />
        <path d="m108 51 64-43-37 79Z" className="fill-orange-500" />
      </g>
    </svg>
  );
}

function LandingCalendar({ today }: { today: string }) {
  const calendar = useCalendar(today);
  return <Calendar calendar={calendar} />;
}

function Hero({ today, canSignIn }: { today: string; canSignIn: boolean }) {
  const { t, lang } = useLocale();
  return (
    <section className="hero-paper relative isolate overflow-hidden border-b">
      <div
        className={`${section} grid grid-cols-1 items-center gap-4 pt-7 pb-6 sm:gap-10 sm:py-14 md:grid-cols-2 md:gap-5 lg:py-17 xl:gap-24`}
      >
        <div className="relative z-10 min-w-0">
          <div className="mb-5 hidden sm:block">
            <Eyebrow>{t("home.heroLabel")}</Eyebrow>
          </div>
          <h1
            className={`text-[2.5rem] leading-[1.14] min-[360px]:text-[2.75rem] sm:text-6xl md:text-5xl lg:text-6xl ${lang === "en" ? "tracking-tight xl:text-[4.25rem]" : "xl:text-7xl"}`}
          >
            {t("home.heroTitle")}
            <br />
            <span className="text-primary dark:text-sidebar-primary">{t("home.heroAccent")}</span>
          </h1>
          <PaperPlane
            className={`pointer-events-none absolute -top-4 -right-2 sm:right-8 sm:w-32 md:hidden ${lang === "en" ? "hidden w-14 min-[390px]:block min-[440px]:w-24" : "w-20 min-[390px]:w-26"}`}
          />
          <p className="mt-3 max-w-md text-sm text-muted-foreground sm:mt-5 sm:text-lg">
            {canSignIn ? t("home.heroDescription") : t("home.guestHeroDescription")}
          </p>
          <Search />
        </div>
        <div className="relative isolate mx-auto w-full max-w-[26rem]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -top-3 -right-1/5 aspect-square w-2/3 rounded-full bg-linear-to-br from-orange-400 to-orange-600 sm:-right-1/6 sm:w-11/12 dark:from-amber-600 dark:to-orange-800" />
            <div className="absolute top-1/5 -left-1/5 h-3/5 w-[150%] -rotate-[32deg] rounded-[100%] border border-primary/90 before:absolute before:inset-x-[7%] before:inset-y-[-5%] before:rounded-[100%] before:border before:border-primary/50" />
            <PaperPlane className="absolute -top-6 right-[102%] hidden w-24 lg:block xl:w-40" />
          </div>
          <Suspense>
            <LandingCalendar today={today} />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

function Recent() {
  const { t } = useLocale();
  const recent = useCompetitionPage("/competitions?scope=global", "dashboard");
  return (
    <section id="recent" className={`${section} py-7 md:py-12`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 md:mb-6">
        <h2 className="sm:text-3xl lg:text-4xl">{t("home.recent")}</h2>
        <AppLink
          href="/competition"
          className="inline-flex items-center gap-2 py-2 text-sm text-link hover:underline"
        >
          {t("home.all")}
          <IconArrowRight size={18} aria-hidden="true" />
        </AppLink>
      </div>
      {recent.data?.items.length === 0 ? (
        <p className="flex flex-wrap gap-x-4 border-y border-t-foreground py-5 text-muted-foreground">
          {t("home.noEvents")}
          <AppLink href="/competition?status=ended" className="text-link hover:underline">
            {t("home.browseArchive")}
          </AppLink>
        </p>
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

const formats = [
  [
    "academic",
    <g key="academic">
      <circle cx="105" cy="45" r="26" className="fill-amber-300" stroke="none" />
      <path d="M20 81h122m-112 9V10" />
      <path d="M64 11v70m54-42v42" strokeDasharray="4 4" />
      <path d="M19 64C59-16 98-7 141 77" strokeWidth="3" />
      <circle cx="64" cy="11" r="5" className="fill-card" />
      <circle cx="118" cy="39" r="5" className="fill-card" />
    </g>,
  ],
  [
    "research",
    <g key="research">
      <circle cx="60" cy="45" r="33" className="fill-chart-2" stroke="none" />
      <path d="M67 11h31M73 11v23L42 79q-6 10 7 10h67q13 0 7-10L92 34V11" className="fill-card" />
      <path d="M61 61q11-7 22 0t21 0l13 21H48Z" className="fill-chart-2" />
      <path d="M73 22h9m-9 9h6m-12 9h11" />
      <circle cx="115" cy="33" r="5" />
      <circle cx="130" cy="18" r="8" />
    </g>,
  ],
  [
    "maker",
    <g key="maker">
      <path d="m31 54 49 28 49-28v9L80 91 31 63Z" className="fill-orange-500" />
      <path d="M31 53V34m98 19V34M80 82V61" strokeDasharray="3 3" />
      <path d="M31 34 80 6l49 28-49 28Z" className="fill-orange-400" />
      <path d="m47 25 49 28m-32-38 49 28M47 43l49-28m-32 38 49-28" />
    </g>,
  ],
  [
    "entrepreneurship",
    <g key="entrepreneurship">
      <circle cx="53" cy="45" r="32" className="fill-chart-2" stroke="none" />
      <path d="M35 86V66h20v20m14 0V52h20v34m14 0V38h20v48" className="fill-card" />
      <path d="M18 86h124M28 57l39-30 17 10 40-25m-21 1 21-1-4 19" />
    </g>,
  ],
] as const;

function Formats() {
  const { t } = useLocale();
  return (
    <section id="formats" className={`${section} pt-5 pb-12 md:pb-20`}>
      <Eyebrow>{t("home.discover")}</Eyebrow>
      <h2 className="mt-3 mb-6 text-3xl sm:text-4xl">{t("home.exploreFormatsTitle")}</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {formats.map(([key, illustration]) => (
          <AppLink
            key={key}
            href={`/competition?type=${key}`}
            className="group min-w-0 border hover:border-foreground hover:shadow-offset motion-safe:transition-transform motion-safe:hover:-translate-y-1"
          >
            <div className="grid-paper grid place-items-center border-b bg-muted/40 py-3 [--grid-size:1rem]">
              <svg
                aria-hidden="true"
                viewBox="0 0 160 100"
                className="w-4/5 max-w-44 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                fill="none"
              >
                {illustration}
              </svg>
            </div>
            <div className="p-3 sm:p-5">
              <h3 className="flex items-center justify-between gap-1 text-sm sm:text-xl">
                <span className="min-w-0 break-words">{t(`home.${key}`)}</span>
                <IconArrowUpRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-link sm:size-5"
                />
              </h3>
              <p className="mt-2 text-xs text-balance text-muted-foreground sm:text-sm">
                {t(`home.${key}Body`)}
              </p>
            </div>
          </AppLink>
        ))}
      </div>
    </section>
  );
}

function Guide({ signedIn, canSignIn }: Access) {
  const { t } = useLocale();
  const steps = [
    "searchTips",
    "compareDeadlines",
    canSignIn || signedIn ? "teamSchedule" : "discussWithTeam",
  ] as const;
  return (
    <section id="solution" className="border-y bg-muted/50">
      <div className={`${section} grid gap-7 py-12 md:grid-cols-[4fr_5fr] md:gap-14 md:py-20`}>
        <div id="problem">
          <Eyebrow>{t("home.guide")}</Eyebrow>
          <h2 className="mt-4 text-3xl leading-tight text-balance whitespace-pre-line sm:text-4xl xl:text-5xl">
            {t("home.registrationDeadlineTitle")}
          </h2>
          <p className="mt-4 max-w-md text-pretty text-muted-foreground">
            {t("home.registrationDeadlineBody")}
          </p>
          <AppLink
            href={signedIn ? "/dashboard" : "/#calendar"}
            className="mt-6 inline-flex items-center gap-2 py-2 text-sm text-link hover:underline"
          >
            {signedIn ? t("home.dashboard") : t("calendar.title")}
            <IconArrowRight aria-hidden="true" size={18} />
          </AppLink>
        </div>
        <ol className="divide-y">
          {steps.map((key, i) => (
            <li className="flex items-start gap-4 py-5 first:pt-0 last:pb-0 sm:gap-7" key={key}>
              <span
                aria-hidden="true"
                className="font-serif text-xl font-semibold tabular-nums text-link"
              >
                0{i + 1}
              </span>
              <div className="space-y-2">
                <h3>{t(`home.${key}Title`)}</h3>
                <p className="max-w-prose text-pretty text-muted-foreground">
                  {t(`home.${key}Body`)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const checks = ["team", "deadline", "files", "receipt"] as const;

function Checklist() {
  const { t } = useLocale();
  const [done, setDone] = useState<(typeof checks)[number][]>([]);
  return (
    <section id="checklist" className="border-b">
      <div
        className={`${section} grid items-center gap-8 py-12 md:grid-cols-[5fr_4fr] md:gap-14 md:py-20`}
      >
        <div className="space-y-4 md:col-start-2">
          <Eyebrow>{t("home.checklist")}</Eyebrow>
          <h2 className="max-w-md text-3xl leading-tight sm:text-4xl lg:text-5xl">
            {t("home.checkTitle")}
          </h2>
          <p className="max-w-md text-muted-foreground">{t("home.checkBody")}</p>
        </div>
        <Card variant="offset" className="gap-3 p-5 sm:p-8 md:col-start-1 md:row-start-1">
          <div className="flex items-center justify-between gap-4">
            <span role="status" className="font-semibold tabular-nums">
              {t("home.progress", { done: done.length, total: checks.length })}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="tracking-normal text-link normal-case"
              onClick={() => setDone([])}
              disabled={!done.length}
            >
              {t("home.reset")}
            </Button>
          </div>
          <div aria-hidden="true" className="h-1 bg-muted">
            <div
              className="h-full origin-left bg-link motion-safe:transition-transform motion-safe:duration-300"
              style={{ transform: `scaleX(${done.length / checks.length})` }}
            />
          </div>
          <fieldset className="divide-y">
            <legend className="sr-only">{t("home.checklist")}</legend>
            {checks.map((item) => (
              <Label
                key={item}
                htmlFor={`check-${item}`}
                className="flex cursor-pointer items-center gap-4 py-4 text-sm leading-relaxed tracking-normal normal-case last:pb-0 sm:text-base"
              >
                <Checkbox
                  id={`check-${item}`}
                  checked={done.includes(item)}
                  onCheckedChange={(checked) =>
                    setDone((items) =>
                      checked ? [...items, item] : items.filter((key) => key !== item),
                    )
                  }
                />
                <span className="peer-data-checked:text-muted-foreground peer-data-checked:line-through">
                  {t(`home.${item}`)}
                </span>
              </Label>
            ))}
          </fieldset>
        </Card>
      </div>
    </section>
  );
}

function Examples({ signedIn, canSignIn }: Access) {
  const { t } = useLocale();
  const publications = "/competition?scope=authored";
  const scenarios = [
    ["robotics", IconUsers, "/competition?discipline=cs,engineering&type=maker"],
    ["workshop", IconChalkboard, "/competition?type=modeling&status=ended"],
    signedIn || canSignIn
      ? ([
          "publisher",
          IconSpeakerphone,
          signedIn ? publications : loginHref(publications),
        ] as const)
      : (["bulletin", IconCalendarWeek, "/competition?status=upcoming"] as const),
  ] as const;
  return (
    <section id="examples" className="border-b bg-muted/50">
      <div className={`${section} py-12 md:py-20`}>
        <h2 className="text-3xl sm:text-4xl">{t("home.examples")}</h2>
        <div className="mt-7 grid gap-6 md:grid-cols-3 lg:gap-12">
          {scenarios.map(([key, Icon, href]) => (
            <article
              key={key}
              className="flex flex-col items-start border-t border-foreground pt-5"
            >
              <h3 className="flex items-center gap-3">
                <Icon aria-hidden="true" className="size-6 shrink-0 text-link" stroke={1.6} />
                {t(`home.${key}Title`)}
              </h3>
              <p className="mt-3 mb-2 text-pretty text-muted-foreground md:mb-4">
                {t(`home.${key}Body`)}
              </p>
              <AppLink
                href={href}
                className="mt-auto inline-flex items-center gap-2 py-3 text-sm font-medium text-link hover:underline"
              >
                {t(`home.${key}Link`)}
                <IconArrowRight aria-hidden="true" className="size-4 shrink-0" />
              </AppLink>
            </article>
          ))}
        </div>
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
                className="text-xl leading-6 text-link after:content-['+'] group-open:rotate-45 motion-safe:transition-transform"
              />
            </summary>
            <p className="max-w-prose pb-5 text-muted-foreground">{t(`home.${key}Answer`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Invitation({ signedIn, canSignIn }: Access) {
  const { t } = useLocale();
  const share = signedIn || canSignIn;
  const target = signedIn ? "/competition/new" : loginHref("/competition/new");
  return (
    <div id="share" className={`${section} pb-12 md:pb-20`}>
      <section className="relative isolate flex flex-wrap items-center justify-between gap-6 overflow-hidden bg-foreground p-6 text-background sm:p-10 lg:py-14 lg:pr-15 lg:pl-40">
        <PaperPlane className="absolute top-1/2 -left-7 -z-10 hidden w-40 -translate-y-1/2 lg:block" />
        <div className="max-w-xl space-y-3">
          <h2 className="text-2xl sm:text-3xl">
            {share ? t("home.shareNoticeTitle") : t("home.prepareForContestTitle")}
          </h2>
          <p className="text-background/85">
            {share ? t("home.shareNoticeBody") : t("home.prepareForContestBody")}
          </p>
        </div>
        <AppLink
          href={share ? target : "/competition?status=ended"}
          className={buttonVariants({
            size: "lg",
            className: "gap-2 px-3 tracking-normal normal-case sm:px-5 sm:text-sm",
          })}
        >
          {share ? t("home.shareNoticeAction") : t("home.browseArchive")}
          <IconArrowRight aria-hidden="true" className="size-4" />
        </AppLink>
      </section>
    </div>
  );
}

export function Landing({ today, ...access }: Access & { today: string }) {
  return (
    <>
      <Hero today={today} canSignIn={access.canSignIn || access.signedIn} />
      <Suspense>
        <Recent />
      </Suspense>
      <Suspense>
        <div className="[&>section]:[contain-intrinsic-block-size:auto_32rem] [&>section]:[content-visibility:auto]">
          <Formats />
          <Guide {...access} />
          <Checklist />
          <Examples {...access} />
          <FAQ />
          <Invitation {...access} />
        </div>
      </Suspense>
    </>
  );
}
