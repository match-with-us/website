import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Markdown } from "@/components/Article";
import { AppLink, ErrorNotice, Loading, Page } from "@/components/common";
import { DetailAction } from "@/components/DetailAction";
import { Status } from "@/components/EventRows";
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
import { formatEndpoint, nextStatusRefresh } from "@/lib/time";
export function Detail({ id }: { id: string }) {
  const { t, lang, localized } = useLocale();
  const back = usePath();
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false);
  const query = useResource<Competition>(`/competitions/${id}`, (item) =>
    nextStatusRefresh([item]),
  );
  const me = useMe().data?.user;
  const cache = useQueryClient();
  const mutate = useMutation({
    mutationFn: (action: { type: "follow" | "withdrawal"; set: boolean }) =>
      api(`/competitions/${id}/${action.type}`, action.set ? "PUT" : "DELETE", undefined, {
        "X-Match-User": me?.id ?? "",
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: [`/competitions/${id}`] }),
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
          {c.withdrawn && <small>{t("detail.withdrawn")}</small>}
          {c.moderated && <small>{t("detail.moderated")}</small>}
        </div>
        <h1>{c.title}</h1>
        <p className="max-w-prose whitespace-pre-line font-content text-lg">{c.summary}</p>
        <p className="text-sm text-muted-foreground">
          {t("detail.publishedBy", {
            displayName: c.author.displayName,
            username: c.author.username,
          })}{" "}
          {localized(c.author.schoolNameZh ?? "", c.author.schoolNameEn ?? "")}
        </p>
      </header>
      <div className="grid gap-5 border-y py-6 sm:grid-cols-3">
        <div>
          <h2 className="mb-2 font-sans text-sm text-muted-foreground">{t("editor.organizer")}</h2>
          <p className="font-content">{c.organizer}</p>
        </div>
        {(["start", "end"] as const).map((k) => (
          <div key={k}>
            <h2 className="mb-2 font-sans text-sm text-muted-foreground">
              {t(k === "start" ? "editor.start" : "editor.end")}
            </h2>
            <time dateTime={c[k].at}>{formatEndpoint(c[k], c.timezone, lang)}</time>
            <p className="text-xs text-muted-foreground">{c.timezone}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {c.registrationUrl && <DetailAction kind="register" href={c.registrationUrl} />}
        {!c.withdrawn && !c.moderated && (
          <DetailAction
            kind={c.followed ? "unfollow" : "follow"}
            href={followHref}
            disabled={mutate.isPending}
            onClick={() => mutate.mutate({ type: "follow", set: !c.followed })}
          />
        )}
        {owner && (
          <>
            <DetailAction kind="edit" href={`/competition/${id}/edit`} />
            {c.withdrawn ? (
              <DetailAction
                kind="republish"
                disabled={mutate.isPending || c.moderated}
                onClick={() => mutate.mutate({ type: "withdrawal", set: false })}
              />
            ) : (
              <AlertDialog open={confirmWithdrawal} onOpenChange={setConfirmWithdrawal}>
                <AlertDialogTrigger
                  render={<DetailAction kind="withdraw" />}
                  disabled={mutate.isPending}
                />
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t("detail.withdraw")}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t("detail.withdrawConfirmation")}
                    </AlertDialogDescription>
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
      </div>
      <section className="space-y-3">
        <h2>{t("editor.sources")}</h2>
        <p className="text-sm text-muted-foreground">{t("detail.organizerRequirements")}</p>
        <ol className="list-inside list-decimal space-y-2">
          {c.sources.map((source, i) => (
            <li key={source.url + i}>
              <a
                href={source.url}
                rel="noreferrer"
                className="text-link underline underline-offset-4"
              >
                {source.label || source.url}
              </a>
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
