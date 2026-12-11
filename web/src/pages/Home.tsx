import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconBookmark from "@tabler/icons-react/icons/IconBookmark";
import IconCalendarEvent from "@tabler/icons-react/icons/IconCalendarEvent";
import IconFilter from "@tabler/icons-react/icons/IconFilter";
import type { ReactNode } from "react";
import { ActionLink } from "@/components/common";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useLocale } from "@/lib/locale";

const section = "mx-auto max-w-7xl px-5 py-10 md:py-20 lg:px-10";
const heading = "max-w-prose text-4xl leading-tight lg:text-5xl";
const questions = ["browse", "publish", "register"] as const;

export function FAQ() {
  const { t } = useLocale();
  if (typeof window === "undefined")
    return (
      <div>
        {questions.map((key) => (
          <details key={key} className="group not-last:border-b">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-6 border border-transparent py-4 font-serif text-base font-semibold">
              {t(`home.${key}Question`)}
              <span
                aria-hidden="true"
                className="size-3.5 shrink-0 text-muted-foreground after:content-['+'] group-open:after:content-['−']"
              />
            </summary>
            <p className="pb-4 text-sm">{t(`home.${key}Answer`)}</p>
          </details>
        ))}
      </div>
    );
  return (
    <Accordion multiple>
      {questions.map((key) => (
        <AccordionItem key={key} value={key}>
          <AccordionTrigger className="font-serif text-base">
            {t(`home.${key}Question`)}
          </AccordionTrigger>
          <AccordionContent>{t(`home.${key}Answer`)}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

export function Landing({ calendar }: { calendar: ReactNode }) {
  const { t } = useLocale();
  return (
    <>
      <section className="@container/hero hero-paper relative isolate overflow-hidden border-b">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:py-20 lg:px-10">
          <div className="space-y-6">
            <div aria-hidden="true" className="h-1 w-14 bg-primary" />
            <h1 className="font-serif text-4xl leading-none @sm/hero:text-5xl @2xl/hero:text-6xl @7xl/hero:text-7xl">
              {t("home.titleFirst")}
              <br />
              <em className="text-primary not-italic dark:text-sidebar-primary">
                {t("home.titleLast")}
              </em>
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
              {t("home.introduction")}
            </p>
            <div className="flex flex-wrap gap-3">
              <ActionLink href="/login" primary>
                {t("account.signIn")}
                <IconArrowRight />
              </ActionLink>
              <ActionLink href="/competition">
                {t("account.browseCompetitions")}
                <IconArrowRight />
              </ActionLink>
            </div>
          </div>
          <div className="relative isolate mx-auto w-full max-w-md pr-2.25 pb-2.5 before:absolute before:inset-[0.6875rem_0_0_0.625rem] before:-z-10 before:rotate-[1.3deg] before:border before:border-(--hero-line) before:bg-(--hero-backing)">
            <div data-island="calendar">{calendar}</div>
          </div>
        </div>
      </section>
      <section id="problem" className={`${section} grid items-start gap-6 md:grid-cols-2`}>
        <h2 className={heading}>{t("home.problemTitle")}</h2>
        <p className="max-w-lg leading-relaxed">{t("home.problemBody")}</p>
      </section>
      <section id="solution" className="border-y bg-muted">
        <div className={section}>
          <h2 className={heading}>{t("home.solutionTitle")}</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {(
              [
                [IconFilter, "explore"],
                [IconCalendarEvent, "compare"],
                [IconBookmark, "follow"],
              ] as const
            ).map(([Icon, key]) => (
              <article className="space-y-3 border-t pt-5" key={key}>
                <Icon
                  aria-hidden="true"
                  className="text-primary dark:text-sidebar-primary"
                  size={24}
                  stroke={1.5}
                />
                <h3>{t(`home.${key}Title`)}</h3>
                <p className="text-muted-foreground">{t(`home.${key}Body`)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section id="faq" className={`${section} grid gap-6 md:grid-cols-[1fr_2fr]`}>
        <h2 className={heading}>{t("home.faqTitle")}</h2>
        <div data-island="faq">
          <FAQ />
        </div>
      </section>
    </>
  );
}
