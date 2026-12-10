import {
  IconAdjustmentsHorizontal,
  IconArrowUpRight,
  IconCalendar,
  IconChevronRight,
  IconPlus,
  IconSearch,
} from "@tabler/icons-react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { ActionLink, ErrorNotice, Loading, PageTitle } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type Competition,
  type Dimension,
  useCompetitionPage,
  useMe,
  useResource,
} from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { formatEndpoint } from "@/lib/time";
export function Status({ value }: { value: string }) {
  const { t } = useLocale();
  return (
    <span className={`status ${value}`}>
      <i />
      {value === "ongoing"
        ? t("进行中", "Ongoing")
        : value === "upcoming"
          ? t("未开始", "Upcoming")
          : t("已结束", "Ended")}
    </span>
  );
}
export function EventRows({ items }: { items: Competition[] }) {
  const { lang, t } = useLocale();
  if (!items.length)
    return (
      <div className="empty">
        <IconCalendar size={28} stroke={1.3} />
        <p>{t("没有符合条件的赛事。", "No matching competitions.")}</p>
      </div>
    );
  return (
    <ul className="event-list">
      {items.map((c) => (
        <li key={c.id}>
          <a href={`/competition/${c.id}`}>
            <div>
              <Status value={c.status} />
              {(c.withdrawn || c.moderated) && (
                <span className="visibility">
                  {c.moderated ? t("已下架", "Moderated") : t("已撤回", "Withdrawn")}
                </span>
              )}
            </div>
            <div className="event-content">
              <h3>{c.title}</h3>
              <span>{c.organizer}</span>
            </div>
            <div className="date-range">
              <IconCalendar size={14} />
              {formatEndpoint(c.start, c.timezone, lang)} –{" "}
              {formatEndpoint(c.end, c.timezone, lang)}
            </div>
            <IconArrowUpRight className="event-arrow" size={17} />
          </a>
        </li>
      ))}
    </ul>
  );
}
export function Directory() {
  const { t } = useLocale();
  const router = useRouter();
  const search = useRouterState({ select: (s) => s.location.searchStr });
  const params = new URLSearchParams(search);
  const me = useMe();
  const dims = useResource<Dimension[]>("/tags");
  const list = useCompetitionPage(`/competitions?${params.toString()}`);
  function update(key: string, value: string) {
    const next = new URLSearchParams(search);
    if (key !== "page") next.delete("page");
    next.set(key, value);
    router.history.push(`/competition?${next.toString()}`);
  }
  const currentPage = list.data?.page || 1;
  return (
    <div className="page">
      <PageTitle
        title={t("赛事目录", "Competition directory")}
        description={t(
          "查找与你的学科、兴趣和时间安排相合的比赛。",
          "Find competitions that fit your interests and schedule.",
        )}
        action={
          me.data?.user?.complete && (
            <ActionLink href="/competition/new" primary>
              <IconPlus />
              {t("创建赛事", "Create competition")}
            </ActionLink>
          )
        }
      />
      <form
        className="search-row"
        onSubmit={(e) => {
          e.preventDefault();
          update("q", String(new FormData(e.currentTarget).get("q") || "").trim());
        }}
      >
        <IconSearch size={20} />
        <Input
          aria-label={t("搜索赛事", "Search competitions")}
          key={params.get("q")}
          name="q"
          defaultValue={params.get("q") || ""}
          placeholder={t("搜索赛事名称、摘要或主办方", "Search titles, summaries or organizers")}
        />
        <Button type="submit">{t("搜索", "Search")}</Button>
      </form>
      <div className="directory-grid">
        <aside className="filters">
          <header>
            <h2>
              <IconAdjustmentsHorizontal size={18} />
              {t("筛选", "Filters")}
            </h2>
            <button
              className="inline-link"
              type="button"
              onClick={() => router.history.push("/competition")}
            >
              {t("重置", "Reset")}
            </button>
          </header>
          {dims.error ? (
            <ErrorNotice error={dims.error} />
          ) : (
            dims.data?.map((d) => {
              const selected = params.has(d.key)
                ? (params.get(d.key) || "").split(",").filter(Boolean)
                : d.tags
                    .filter((tag) => d.key !== "status" || tag.key !== "ended")
                    .map((tag) => tag.key);
              return (
                <fieldset key={d.key}>
                  <legend>{t(d.nameZh, d.nameEn)}</legend>
                  {d.tags.map((tag) => (
                    <label key={tag.key}>
                      <input
                        type="checkbox"
                        checked={selected.includes(tag.key)}
                        onChange={(e) =>
                          update(
                            d.key,
                            (e.target.checked
                              ? [...selected, tag.key]
                              : selected.filter((k) => k !== tag.key)
                            ).join(","),
                          )
                        }
                      />
                      {t(tag.nameZh, tag.nameEn)}
                    </label>
                  ))}
                </fieldset>
              );
            })
          )}
        </aside>
        <div className="directory-results">
          <div className="result-count" aria-live="polite">
            {list.data && t(`共 ${list.data.total} 场赛事`, `${list.data.total} competitions`)}
          </div>
          {list.isPending ? (
            <Loading />
          ) : list.error ? (
            <ErrorNotice error={list.error} />
          ) : (
            <EventRows items={list.data.items} />
          )}
          {list.data && list.data.total > list.data.pageSize && (
            <nav className="pagination" aria-label={t("分页", "Pagination")}>
              <Button
                variant="outline"
                disabled={currentPage <= 1}
                onClick={() => update("page", String(currentPage - 1))}
              >
                {t("上一页", "Previous")}
              </Button>
              <span>
                {currentPage} / {Math.ceil(list.data.total / list.data.pageSize)}
              </span>
              <Button
                variant="outline"
                disabled={currentPage * list.data.pageSize >= list.data.total}
                onClick={() => update("page", String(currentPage + 1))}
              >
                {t("下一页", "Next")}
                <IconChevronRight />
              </Button>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
