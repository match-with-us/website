import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ErrorNotice, Loading, Page } from "@/components/common";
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
import { ApiError, api, type Competition, loginHref, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { nextStatusRefresh } from "@/lib/time";
export function DetailStatus({ id }: { id: string }) {
  const { t } = useLocale();
  const query = useResource<Competition>(`/competitions/${id}`, (item) =>
    nextStatusRefresh([item]),
  );
  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 404) location.reload();
  }, [query.error]);
  const item = query.data;
  if (!item) return null;
  return (
    <>
      <Status value={item.status} />
      {item.withdrawn && <small>{t("detail.withdrawn")}</small>}
      {item.moderated && <small>{t("detail.moderated")}</small>}
    </>
  );
}
export function Detail({ id }: { id: string }) {
  const { t } = useLocale();
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false);
  const query = useResource<Competition>(`/competitions/${id}`);
  const me = useMe().data?.user;
  const cache = useQueryClient();
  const mutate = useMutation({
    mutationFn: (action: { type: "follow" | "withdrawal"; set: boolean }) =>
      api(`/competitions/${id}/${action.type}`, action.set ? "PUT" : "DELETE"),
    onSuccess: (_, action) => {
      if (action.type === "withdrawal") location.reload();
      else return cache.invalidateQueries();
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
  const back = location.pathname + location.search;
  const followHref = !me
    ? loginHref(back)
    : !me.complete
      ? `/settings/profile?returnTo=${encodeURIComponent(back)}`
      : undefined;
  return (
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
                disabled={mutate.isPending || c.moderated}
              />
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
    </div>
  );
}
