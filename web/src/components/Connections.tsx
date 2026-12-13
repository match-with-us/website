import { useMutation, useQuery } from "@tanstack/react-query";
import { useMe } from "@/lib/api";
import { type Connection, connectionRequest } from "@/lib/connections";
import { useLocale } from "@/lib/locale";
import { ErrorNotice, Loading } from "./common";
import { useMcpUrl } from "./ImportHelp";
import { Button } from "./ui/button";

type Grant = Connection & { id: string; createdAt: string };

export function Connections() {
  const { t, lang } = useLocale();
  const enabled = !!useMcpUrl();
  const owner = useMe().data?.user?.id;
  const grants = useQuery({
    queryKey: ["connections", owner],
    queryFn: () => connectionRequest<Grant[]>("connections", owner ?? ""),
    enabled: !!owner && enabled,
  });
  const revoke = useMutation({
    mutationFn: (id: string) =>
      connectionRequest<void>(`connections/${encodeURIComponent(id)}`, owner ?? "", "DELETE"),
    onSuccess: () => grants.refetch(),
  });
  if (!enabled || !owner) return null;
  return (
    <section className="space-y-4 border-t pt-6">
      <h2>{t("imports.connections")}</h2>
      {grants.error ? (
        <ErrorNotice error={grants.error} />
      ) : !grants.data ? (
        <Loading />
      ) : grants.data.length === 0 ? (
        <p className="text-muted-foreground">{t("imports.none")}</p>
      ) : (
        grants.data.map((grant) => (
          <div
            key={grant.id}
            className="flex flex-wrap items-center justify-between gap-4 border p-4"
          >
            <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
              <strong>
                <bdi>{grant.clientName}</bdi>
              </strong>
              <p>
                <bdi>{grant.redirectUri}</bdi>
              </p>
              <small>{new Date(grant.createdAt).toLocaleDateString(lang)}</small>
            </div>
            <Button
              variant="outline"
              disabled={revoke.isPending}
              onClick={() => revoke.mutate(grant.id)}
            >
              {t("imports.disconnect")}
            </Button>
          </div>
        ))
      )}
      {revoke.error && <ErrorNotice error={revoke.error} />}
    </section>
  );
}
