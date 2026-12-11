import IconArrowLeft from "@tabler/icons-react/icons/IconArrowLeft";
import IconBookmark from "@tabler/icons-react/icons/IconBookmark";
import IconBookmarkFilled from "@tabler/icons-react/icons/IconBookmarkFilled";
import IconCalendarEvent from "@tabler/icons-react/icons/IconCalendarEvent";
import IconExternalLink from "@tabler/icons-react/icons/IconExternalLink";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActionLink, ErrorNotice, External, Loading, Page } from "@/components/common";
import { Status } from "@/components/EventRows";
import { Markdown } from "@/components/Markdown";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, type Competition, type Dimension, loginHref, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { formatEndpoint, nextStatusRefresh } from "@/lib/time";
export function Detail({ id }: { id: string }) {
  const { localized, t, lang } = useLocale();
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false);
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
      <Page>
        <ErrorNotice error={query.error} />
      </Page>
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
    <Page>
      <a
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        href="/competition"
      >
        <IconArrowLeft size={16} />
        {t("detail.directory")}
      </a>
      <div className="space-y-4 border-b pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Status value={c.status} />
          {c.withdrawn && <span>{t("detail.withdrawn")}</span>}
          {c.moderated && <span>{t("detail.moderated")}</span>}
        </div>
        <h1>{c.title}</h1>
        <p className="max-w-prose text-lg text-muted-foreground">{c.summary}</p>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <strong>{c.organizer}</strong>
          <span>
            {t("detail.publishedBy", {
              displayName: c.author.displayName,
              username: c.author.username,
            })}
            {(c.author.schoolNameZh || c.author.schoolNameEn) &&
              ` · ${localized(c.author.schoolNameZh || "", c.author.schoolNameEn || "")}`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tags.data?.flatMap((d) =>
            d.tags
              .filter((tag) => c.tags[d.key]?.includes(tag.key))
              .map((tag) => (
                <Badge variant="outline" key={d.key + tag.key}>
                  {localized(tag.nameZh, tag.nameEn)}
                </Badge>
              )),
          )}
        </div>
      </div>
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
          <h2>{t("detail.notes")}</h2>
          {c.notes ? (
            <Markdown text={c.notes} />
          ) : (
            <p className="text-muted-foreground">{t("detail.checkSources")}</p>
          )}
          <h2>{t("editor.sources")}</h2>
          <ol className="list-decimal space-y-2 pl-5">
            {c.sources.map((s) => (
              <li key={s.url + (s.label || "")}>
                <External href={s.url}>{s.label || s.url}</External>
              </li>
            ))}
          </ol>
        </div>
        <aside className="row-start-1 grid gap-3 border bg-card p-5 text-card-foreground md:row-start-auto">
          <h3 className="flex items-center gap-2">
            <IconCalendarEvent size={19} />
            {t("editor.schedule")}
          </h3>
          <dl className="space-y-1 text-sm [&_dt]:mt-2 [&_dt]:text-muted-foreground">
            <dt>{t("calendar.starts")}</dt>
            <dd>{formatEndpoint(c.start, c.timezone, lang)}</dd>
            <dt>{t("calendar.ends")}</dt>
            <dd>{formatEndpoint(c.end, c.timezone, lang)}</dd>
            <dt>{t("editor.timeZone")}</dt>
            <dd>{c.timezone}</dd>
          </dl>
          {c.registrationUrl && (
            <ActionLink href={c.registrationUrl} primary>
              {t("detail.register")}
              <IconExternalLink />
            </ActionLink>
          )}
          {!c.withdrawn && !c.moderated && (
            <Button disabled={mutate.isPending} variant="outline" onClick={follow}>
              {c.followed ? <IconBookmarkFilled /> : <IconBookmark />}
              {c.followed ? t("detail.unfollow") : t("detail.follow")}
            </Button>
          )}
          {owner && (
            <>
              <ActionLink href={`/competition/${id}/edit`}>{t("editor.edit")}</ActionLink>
              {c.withdrawn ? (
                <Button
                  variant="outline"
                  disabled={mutate.isPending || c.moderated}
                  onClick={() => mutate.mutate({ type: "withdrawal", set: false })}
                >
                  {t("detail.republish")}
                </Button>
              ) : (
                <AlertDialog open={confirmWithdrawal} onOpenChange={setConfirmWithdrawal}>
                  <AlertDialogTrigger
                    render={<Button variant="destructive" />}
                    disabled={mutate.isPending || c.moderated}
                  >
                    {t("detail.withdraw")}
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t("detail.withdraw")}</AlertDialogTitle>
                      <AlertDialogDescription>{t("detail.withdrawPrompt")}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        onClick={() => {
                          setConfirmWithdrawal(false);
                          mutate.mutate({ type: "withdrawal", set: true });
                        }}
                      >
                        {t("detail.withdraw")}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </>
          )}
          {mutate.error && <ErrorNotice error={mutate.error} />}
        </aside>
      </div>
    </Page>
  );
}
