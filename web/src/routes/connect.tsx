import IconPlugConnected from "@tabler/icons-react/icons/IconPlugConnected";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Brand, ErrorNotice, Loading, Page } from "@/components/common";
import { PreferenceControls } from "@/components/PreferencesControls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { type Connection, connectionRequest } from "@/lib/connections";
import { useLocale } from "@/lib/locale";
import { pageOptions } from "@/lib/page";
import { useURLSearch } from "@/lib/search";

export const Route = createFileRoute("/connect")({ ...pageOptions, component: Connect });

function Connect() {
  return (
    <section className="grid-paper min-h-dvh px-4 py-5 sm:p-8">
      <header className="@container mx-auto flex max-w-5xl items-center justify-between gap-2">
        <Brand compact />
        <PreferenceControls />
      </header>
      <Consent />
    </section>
  );
}

function Consent() {
  const { t } = useLocale();
  const user = Route.useLoaderData().resources["/viewer"].user;
  const request = new URLSearchParams(useURLSearch()).get("request");
  const consent = useQuery({
    queryKey: ["consent", user?.id, request],
    queryFn: () =>
      connectionRequest<Connection>(
        `consent?request=${encodeURIComponent(request ?? "")}`,
        user?.id ?? "",
      ),
    enabled: !!request && !!user,
    retry: false,
    gcTime: 0,
  });
  const answer = useMutation({
    mutationFn: (allow: boolean) =>
      connectionRequest<{ redirect: string }>("consent", user?.id ?? "", "POST", {
        request,
        allow,
      }),
    onSuccess: ({ redirect }) => location.assign(redirect),
  });
  if (!user || !request || consent.error)
    return (
      <Page>
        <p role="alert">{t("imports.expired")}</p>
      </Page>
    );
  if (!consent.data)
    return (
      <Page>
        <Loading />
      </Page>
    );
  return (
    <Card
      variant="offset"
      size="sm"
      className="mx-auto mt-8 max-w-lg sm:mt-16 sm:[--card-spacing:--spacing(8)]"
    >
      <CardHeader>
        <IconPlugConnected className="mb-2 text-link" size={28} />
        <h1 className="text-3xl sm:text-4xl">{t("imports.consentTitle")}</h1>
        <p className="text-muted-foreground">{t("imports.account", { name: user.username })}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1 border-l-2 border-link bg-muted p-4 [overflow-wrap:anywhere]">
          <strong>
            <bdi>{consent.data.clientName}</bdi>
          </strong>
          <p className="text-xs text-muted-foreground">{t("imports.destination")}</p>
          <bdi className="font-mono">{consent.data.redirectUri}</bdi>
        </div>
        <p>{t("imports.grant")}</p>
        <p>{t("imports.limits")}</p>
        <p className="text-muted-foreground">{t("imports.trust")}</p>
        {answer.error && <ErrorNotice error={answer.error} />}
      </CardContent>
      <CardFooter className="flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={answer.isPending} onClick={() => answer.mutate(false)}>
          {t("imports.reject")}
        </Button>
        <Button disabled={answer.isPending} onClick={() => answer.mutate(true)}>
          {t("imports.approve")}
        </Button>
      </CardFooter>
    </Card>
  );
}
