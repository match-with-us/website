import {
  IconArrowRight,
  IconBookmark,
  IconCalendarEvent,
  IconFilter,
  IconMinus,
  IconPlus,
} from "@tabler/icons-react";
import { useState } from "react";
import { Calendar } from "@/components/Calendar";
import { ActionLink, ErrorNotice, Loading, PageTitle } from "@/components/common";
import { useCompetitionPage, useMe } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { EventRows } from "./Directory";

function Landing() {
  const { t } = useLocale();
  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-in">
          <div className="hero-copy">
            <div className="rule-mark" aria-hidden="true" />
            <h1>
              {t("发现你的", "Find your next")}
              <br />
              <em>{t("下一场竞赛。", "competition.")}</em>
            </h1>
            <p>
              {t(
                "在一个地方查找高校赛事，对照赛期与学科方向，把感兴趣的比赛放进自己的日历。",
                "Discover university competitions across disciplines, compare dates, and keep the opportunities you care about in one calendar.",
              )}
            </p>
            <div className="hero-actions">
              <ActionLink href="/login" primary>
                {t("校园账号登录", "University sign-in")}
                <IconArrowRight />
              </ActionLink>
              <a className="text-action" href="/competition">
                {t("浏览赛事", "Browse competitions")}
                <IconArrowRight size={16} />
              </a>
            </div>
          </div>
          <div className="hero-calendar">
            <Calendar />
          </div>
        </div>
      </section>
      <section id="problem" className="editorial problem">
        <header>
          <h2>{t("好赛事，散落在各处。", "Great opportunities are scattered.")}</h2>
        </header>
        <p>
          {t(
            "一张海报、一篇推送、一条群聊消息。等你找回报名网页，可能已经错过了比赛。赛事目录把分散的公告整理成可查找、可核对的条目。",
            "A campus poster, a newsletter, a link in a group chat. By the time you find the announcement again, the event may be over. A shared directory keeps the original sources, dates and disciplines together.",
          )}
        </p>
      </section>
      <section id="solution" className="solution-section">
        <div className="editorial">
          <h2>{t("从发现到参加", "From discovery to your calendar")}</h2>
          <div className="steps">
            {[
              [
                IconFilter,
                t("按兴趣筛选", "Explore by interest"),
                t(
                  "组合学科、赛事类型和状态，缩小查找范围。",
                  "Combine disciplines, formats and status to narrow your search.",
                ),
              ],
              [
                IconCalendarEvent,
                t("核对正式赛期", "Compare the dates"),
                t(
                  "阅读赛程、备注与原始公告，前往主办方页面报名。",
                  "Read the schedule and original notices, then register with the organizer.",
                ),
              ],
              [
                IconBookmark,
                t("关注值得投入的赛事", "Follow a competition"),
                t(
                  "使用校园账号登录，让关注的比赛出现在个人月历。",
                  "Sign in with your university and track followed events in your personal calendar.",
                ),
              ],
            ].map(([Icon, title, body]) => {
              const I = Icon as typeof IconFilter;
              return (
                <article key={String(title)}>
                  <I size={24} stroke={1.5} />
                  <h3>{String(title)}</h3>
                  <p>{String(body)}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>
      <section className="editorial faq" id="faq">
        <h2>{t("常见问题", "Common questions")}</h2>
        <div>
          {[
            [
              t("谁可以查看比赛？", "Who can browse competitions?"),
              t(
                "任何人都可以浏览公开赛事、来源和全站月历。",
                "Anyone can browse public listings, their sources and the global calendar.",
              ),
            ],
            [
              t("怎样发布一场竞赛？", "How can I publish a competition?"),
              t(
                "使用已接入的高校账号登录，完善资料后，在赛事目录选择创建赛事。",
                "Sign in with a supported university account, complete your profile, then choose Create competition in the directory.",
              ),
            ],
            [
              t("在哪里报名？", "Where do I register?"),
              t(
                "赛事详情提供主办方报名链接或来源公告，由主办方处理报名。",
                "Open the registration link or original notice on the detail page. The organizer handles enrollment.",
              ),
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <IconPlus className="plus" size={18} />
                <IconMinus className="minus" size={18} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
function DashboardColumn({ scope }: { scope: "global" | "personal" }) {
  const { t } = useLocale();
  const data = useCompetitionPage(`/competitions?scope=${scope}`);
  return (
    <section className="dash-column">
      <h2>{scope === "global" ? t("全站赛事", "All competitions") : t("我的关注", "Following")}</h2>
      <Calendar scope={scope} />
      {data.error ? (
        <ErrorNotice error={data.error} />
      ) : data.data ? (
        <EventRows items={data.data.items} />
      ) : (
        <Loading />
      )}
      <a
        className="inline-link"
        href={`/competition${scope === "personal" ? "?scope=personal" : ""}`}
      >
        {t("查看列表", "View directory")}
        <IconArrowRight size={16} />
      </a>
    </section>
  );
}
function Dashboard() {
  const { t } = useLocale();
  const [tab, setTab] = useState("personal");
  return (
    <div className="page">
      <PageTitle
        title={t("我的工作台", "Dashboard")}
        description={t(
          "对照个人与全站赛期。",
          "Your calendar alongside the competition directory.",
        )}
      />
      <fieldset className="dash-tabs" aria-label={t("日历范围", "Calendar scope")}>
        {(["personal", "global"] as const).map((scope) => (
          <button
            type="button"
            aria-pressed={scope === tab}
            key={scope}
            onClick={() => setTab(scope)}
          >
            {scope === "global" ? t("全站", "All competitions") : t("个人", "Following")}
          </button>
        ))}
      </fieldset>
      <div className={`dashboard active-${tab}`}>
        <DashboardColumn scope="personal" />
        <DashboardColumn scope="global" />
      </div>
    </div>
  );
}
export function Home() {
  const me = useMe();
  return me.isPending ? (
    <Loading />
  ) : me.error ? (
    <ErrorNotice error={me.error} />
  ) : me.data?.user ? (
    <Dashboard />
  ) : (
    <Landing />
  );
}
