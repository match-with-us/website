import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Markdown } from "@/components/Article";
import { AppLink, ErrorNotice, Loading, Page } from "@/components/common";
import { DetailAction } from "@/components/DetailAction";
import { Status } from "@/components/EventRows";
import { HashtagLinks } from "@/components/Hashtags";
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
import { api, type Competition, loginHref, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { usePath } from "@/lib/search";
import { formatEndpoint, hasAutomaticStatus, nextStatusRefresh } from "@/lib/time";
export function Detail({ id }: { id: string }) {
  const { t, lang, localized } = useLocale();
  const back = usePath();
  const [confirmation, setConfirmation] = useState<{ id: string; revision: number } | null>(null);
  const query = useResource<Competition>(`/competitions/${id}`, (item) =>
    nextStatusRefresh([item]),
  );
  const me = useMe().data?.user;
  const cache = useQueryClient();
  const mutate = useMutation({
    mutationFn: (action: "follow" | "unfollow" | "withdraw" | "republish" | "delete") => {
      const user = { "X-Match-User": me?.id ?? "" };
      const path = `/competitions/${id}`;
      if (action === "follow" || action === "unfollow")
        return api(`${path}/follow`, action === "follow" ? "PUT" : "DELETE", undefined, user);
      const headers = { ...user, "If-Match": `"${query.data?.revision}"` };
      if (action === "delete") return api(path, "DELETE", undefined, headers);
      return api(`${path}/publication`, "PUT", { published: action === "republish" }, headers);
    },
    onSuccess: (_, action) => {
      if (action === "delete") {
        location.assign("/competition?scope=authored&published=false");
        return;
      }
      return cache.invalidateQueries({ queryKey: [`/competitions/${id}`] });
    },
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

  const destructive = c.published ? "withdraw" : "delete";
  const canRepublish =
    !c.published &&
    c.everPublished &&
    c.title &&
    c.summary &&
    c.organizer &&
    !!c.tags.discipline?.length &&
    !!c.tags.type?.length &&
    (c.manualStatus || hasAutomaticStatus(c));
  const followHref = !me
    ? loginHref(back)
    : !me.complete
      ? `/settings/profile?returnTo=${encodeURIComponent(back)}`
      : undefined;
  return (
    <Page className="max-w-5xl space-y-8 [overflow-wrap:anywhere]">
      <AppLink className="block w-fit text-sm text-link hover:underline" href="/competition">
        ← {t("detail.directory")}
      </AppLink>
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Status value={c.status} />
          {!c.published && <small className="border px-2 py-1">{t("directory.unpublished")}</small>}
          {c.manualStatus && (
            <small className="text-muted-foreground">{t("detail.statusByAuthor")}</small>
          )}
          {c.moderated && <small>{t("detail.moderated")}</small>}
        </div>
        <h1>{c.title || t("detail.untitled")}</h1>
        <HashtagLinks tags={c.hashtags} />
        <p className="max-w-prose whitespace-pre-line font-content text-lg">{c.summary}</p>
        {!c.published ? (
          <p className="border-l-2 border-link bg-muted px-3 py-2 text-sm">{t("detail.private")}</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("detail.publishedBy", {
              displayName: c.author.displayName,
              username: c.author.username,
            })}{" "}
            {localized(c.author.schoolNameZh ?? "", c.author.schoolNameEn ?? "")}
          </p>
        )}
      </header>
      <div className="grid gap-5 border-y py-6 sm:grid-cols-3">
        <div>
          <h2 className="mb-2 font-sans text-sm text-muted-foreground">{t("editor.organizer")}</h2>
          <p className="font-content">{c.organizer || "—"}</p>
        </div>
        <div className="grid gap-5 sm:col-span-2 sm:grid-cols-2">
          {(["registrationStart", "registrationEnd", "start", "end"] as const).map(
            (k) =>
              c[k] && (
                <div key={k}>
                  <h2 className="mb-2 font-sans text-sm text-muted-foreground">
                    {t(`editor.${k}`)}
                  </h2>
                  <time dateTime={c[k].at}>{formatEndpoint(c[k], c.timezone, lang)}</time>
                  <p className="text-xs text-muted-foreground">{c.timezone}</p>
                </div>
              ),
          )}
          {!c.start && !c.end && (
            <p className="text-sm text-muted-foreground">{t("detail.noSchedule")}</p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {c.registrationUrl && <DetailAction kind="register" href={c.registrationUrl} />}
        {c.published && !c.moderated && (
          <DetailAction
            kind={c.followed ? "unfollow" : "follow"}
            href={followHref}
            disabled={mutate.isPending}
            onClick={() => mutate.mutate(c.followed ? "unfollow" : "follow")}
          />
        )}
        {owner && (
          <>
            <DetailAction kind="edit" href={`/competition/${id}/edit`} />
            {canRepublish && (
              <DetailAction
                kind="republish"
                disabled={mutate.isPending || c.moderated}
                onClick={() => mutate.mutate("republish")}
              />
            )}
            <AlertDialog
              key={destructive}
              open={confirmation?.id === id && confirmation.revision === c.revision}
              onOpenChange={(open) => setConfirmation(open ? { id, revision: c.revision } : null)}
            >
              <AlertDialogTrigger
                render={<DetailAction kind={destructive} />}
                disabled={mutate.isPending}
              />
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t(`detail.${destructive}`)}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t(`detail.${destructive}Confirmation`)}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => {
                      setConfirmation(null);
                      mutate.mutate(destructive);
                    }}
                  >
                    {t(`detail.${destructive}`)}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
        {mutate.error && <ErrorNotice error={mutate.error} />}
      </div>
      <section className="space-y-3">
        <h2>{t("editor.sources")}</h2>
        <p className="text-sm text-muted-foreground">
          {t(c.sources.length ? "detail.organizerRequirements" : "detail.noSources")}
        </p>
        <ol className="list-inside list-decimal space-y-2">
          {c.sources.map((source, i) => (
            <li key={source.url + i}>
              {source.url ? (
                <a
                  href={source.url}
                  rel="noreferrer"
                  className="text-link underline underline-offset-4"
                >
                  {source.label || source.url}
                </a>
              ) : (
                source.label
              )}
            </li>
          ))}
        </ol>
      </section>
      {c.notes && (
        <section className="min-w-0 space-y-4 border-t pt-6">
          <h2>{t("detail.notes")}</h2>
          <Markdown text={c.notes} />
        </section>
      )}
    </Page>
  );
}
