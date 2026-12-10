import {
  IconArrowLeft,
  IconBookmark,
  IconBookmarkFilled,
  IconCalendarEvent,
  IconExternalLink,
} from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ActionLink, ErrorNotice, External, Loading } from "@/components/common";
import { Markdown } from "@/components/Markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, type Competition, type Dimension, loginHref, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { formatEndpoint, nextStatusRefresh } from "@/lib/time";
import { Status } from "./Directory";
export function Detail({ id }: { id: string }) {
  const { t, lang } = useLocale();
  const query = useResource<Competition>(`/competitions/${id}`, (event) =>
    nextStatusRefresh([event]),
  );
  const tags = useResource<Dimension[]>("/tags");
  const me = useMe().data?.user;
  const cache = useQueryClient();
  const mutate = useMutation({
    mutationFn: (action: { type: "follow" | "withdrawal"; set: boolean }) =>
      api(`/competitions/${id}/${action.type}`, action.set ? "PUT" : "DELETE"),
    onSuccess: () => cache.invalidateQueries(),
  });
  if (query.isPending) return <Loading />;
  if (query.error)
    return (
      <div className="page">
        <ErrorNotice error={query.error} />
      </div>
    );
  const c = query.data;
  const owner = me?.id === c.author.id;
  const follow = () => {
    const back = `/competition/${id}`;
    if (!me) location.assign(loginHref(back));
    else if (!me.complete) location.assign(`/profile?returnTo=${encodeURIComponent(back)}`);
    else mutate.mutate({ type: "follow", set: !c.followed });
  };
  return (
    <div className="page detail">
      <a className="back" href="/competition">
        <IconArrowLeft size={16} />
        {t("赛事目录", "Competition directory")}
      </a>
      <div className="detail-head">
        <div className="tag-group">
          <Status value={c.status} />
          {c.withdrawn && <span>{t("已撤回", "Withdrawn")}</span>}
          {c.moderated && <span>{t("已下架", "Moderated")}</span>}
        </div>
        <h1>{c.title}</h1>
        <p className="lead">{c.summary}</p>
        <div className="byline">
          <strong>{c.organizer}</strong>
          <span>
            {t("上传者", "Published by")} {c.author.displayName} · @{c.author.username}
            {(c.author.schoolNameZh || c.author.schoolNameEn) &&
              ` · ${t(c.author.schoolNameZh || "", c.author.schoolNameEn || "")}`}
          </span>
        </div>
        <div className="tag-group">
          {tags.data?.flatMap((d) =>
            d.tags
              .filter((tag) => c.tags[d.key]?.includes(tag.key))
              .map((tag) => (
                <Badge className="chip" variant="outline" key={d.key + tag.key}>
                  {t(tag.nameZh, tag.nameEn)}
                </Badge>
              )),
          )}
        </div>
      </div>
      <div className="detail-grid">
        <div>
          <h2>{t("赛事备注", "Competition notes")}</h2>
          {c.notes ? (
            <Markdown text={c.notes} />
          ) : (
            <p className="muted">
              {t("主办方公告中可查看完整要求。", "See the original notices for full requirements.")}
            </p>
          )}
          <h2>{t("信息来源", "Sources")}</h2>
          <ol className="sources">
            {c.sources.map((s) => (
              <li key={s.url + (s.label || "")}>
                <External href={s.url}>{s.label || s.url}</External>
              </li>
            ))}
          </ol>
        </div>
        <aside className="detail-panel">
          <h3>
            <IconCalendarEvent size={19} />
            {t("正式赛期", "Competition schedule")}
          </h3>
          <dl>
            <dt>{t("开始", "Starts")}</dt>
            <dd>{formatEndpoint(c.start, c.timezone, lang)}</dd>
            <dt>{t("结束", "Ends")}</dt>
            <dd>{formatEndpoint(c.end, c.timezone, lang)}</dd>
            <dt>{t("赛事时区", "Event time zone")}</dt>
            <dd>{c.timezone}</dd>
          </dl>
          {c.registrationUrl && (
            <ActionLink href={c.registrationUrl} primary>
              {t("前往报名", "Register with organizer")}
              <IconExternalLink />
            </ActionLink>
          )}
          {!c.withdrawn && !c.moderated && (
            <Button disabled={mutate.isPending} variant="outline" onClick={follow}>
              {c.followed ? <IconBookmarkFilled /> : <IconBookmark />}
              {c.followed ? t("取消关注", "Unfollow") : t("关注赛事", "Follow competition")}
            </Button>
          )}
          {owner && (
            <>
              <ActionLink href={`/competition/${id}/edit`}>
                {t("编辑赛事", "Edit competition")}
              </ActionLink>
              <Button
                variant="ghost"
                disabled={mutate.isPending || c.moderated}
                onClick={() => {
                  if (
                    c.withdrawn ||
                    confirm(
                      t(
                        "撤回后，公开页面将隐藏这场赛事。继续？",
                        "Withdraw this competition from public listings?",
                      ),
                    )
                  )
                    mutate.mutate({ type: "withdrawal", set: !c.withdrawn });
                }}
              >
                {c.withdrawn ? t("重新公开", "Republish") : t("撤回赛事", "Withdraw competition")}
              </Button>
            </>
          )}
          {mutate.error && <ErrorNotice error={mutate.error} />}
        </aside>
      </div>
    </div>
  );
}
