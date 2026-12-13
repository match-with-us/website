import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconDeviceLaptop from "@tabler/icons-react/icons/IconDeviceLaptop";
import IconLockAccess from "@tabler/icons-react/icons/IconLockAccess";
import IconMessages from "@tabler/icons-react/icons/IconMessages";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import { useState } from "react";
import { ErrorNotice, Loading, Page, PageTitle } from "@/components/common";
import { EventRows } from "@/components/EventRows";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  api,
  type Session,
  safeReturnTo,
  type User,
  useCompetitionPage,
  useResource,
  type Viewer,
} from "@/lib/api";
import { useLocale } from "@/lib/locale";

function returnPath() {
  return safeReturnTo(new URLSearchParams(location.search).get("returnTo"));
}
type PublicProfile = Viewer & { showSchool: boolean };
function ProfileForm({ user }: { user: PublicProfile }) {
  const { t } = useLocale();
  const query = useQueryClient();
  const [owner] = useState(user.id);
  const [success, setSuccess] = useState(false);
  const hydrated = useHydrated();
  const save = useMutation({
    mutationFn: (body: { username: string; displayName: string; showSchool: boolean }) =>
      api<{ user: PublicProfile }>("/me?view=profile", "PATCH", body, { "X-Match-User": owner }),
    onSuccess: (data) => {
      query.setQueryData(["/me/profile"], data);
      const { id, username, displayName, complete } = data.user;
      query.setQueryData(["/viewer"], { user: { id, username, displayName, complete } });
      const destination = new URLSearchParams(location.search).get("returnTo");
      if (destination || !user.complete) {
        location.assign(returnPath());
        return;
      }

      setSuccess(true);
    },
  });
  return (
    <form
      method="post"
      className="grid max-w-lg justify-items-start gap-5"
      onChange={() => setSuccess(false)}
      onSubmit={(e) => {
        e.preventDefault();
        const v = new FormData(e.currentTarget);
        save.mutate({
          username: String(v.get("username")).trim(),
          displayName: String(v.get("displayName")).trim(),
          showSchool: v.has("showSchool"),
        });
      }}
    >
      <Field>
        <FieldLabel htmlFor="username">{t("account.username")}</FieldLabel>
        <Input
          autoComplete="username"
          id="username"
          name="username"
          minLength={3}
          maxLength={32}
          pattern="[a-z0-9_]{3,32}"
          defaultValue={user.username || ""}
          required
          aria-describedby="handle-help"
        />
      </Field>
      <small id="handle-help">{t("account.usernameRequirements")}</small>
      <Field>
        <FieldLabel htmlFor="displayName">{t("account.displayName")}</FieldLabel>
        <Input
          autoComplete="nickname"
          id="displayName"
          name="displayName"
          maxLength={80}
          defaultValue={user.displayName || ""}
          required
        />
      </Field>
      <Label htmlFor="show-school">
        <Checkbox id="show-school" name="showSchool" defaultChecked={user.showSchool} />
        {t("account.showSchool")}
      </Label>
      {success && <p role="status">{t("account.saved")}</p>}
      {save.error && <ErrorNotice error={save.error} />}
      <Button type="submit" disabled={!hydrated || save.isPending}>
        {t("account.save")}
      </Button>
    </form>
  );
}
function Publications() {
  const { t } = useLocale();
  const [page, setPage] = useState(1);
  const q = useCompetitionPage(`/competitions?scope=authored&page=${page}`);
  return (
    <section className="space-y-4 border-t pt-6">
      <h2>{t("account.publications")}</h2>
      {q.data ? (
        <>
          <EventRows items={q.data.items} />
          {q.data.total > q.data.pageSize && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-4 text-sm">
              <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
                {t("account.previous")}
              </Button>
              <Button
                disabled={page * q.data.pageSize >= q.data.total}
                onClick={() => setPage(page + 1)}
              >
                {t("account.next")}
              </Button>
            </div>
          )}
        </>
      ) : q.error ? (
        <ErrorNotice error={q.error} />
      ) : (
        <Loading />
      )}
    </section>
  );
}
export function Profile() {
  const { t } = useLocale();
  const user = useResource<{ user: PublicProfile }>("/me/profile").data?.user;
  return (
    <section className="space-y-5">
      <div className="typeset">
        <h2>{t("navigation.profile")}</h2>
        <p>{user?.complete ? t("account.profileDescription") : t("account.incomplete")}</p>
      </div>
      {user && <ProfileForm user={user} />} {user?.complete && <Publications />}
    </section>
  );
}
export function Security() {
  const { localized, t, lang } = useLocale();
  const user = useResource<{ user: User }>("/me").data?.user;
  const sessions = useResource<Session[]>("/me/sessions");
  const client = useQueryClient();
  const headers = { "X-Match-User": user?.id ?? "" };
  const revoke = useMutation({
    mutationFn: (s: Session) =>
      s.current
        ? api("/auth/logout", "POST", undefined, headers)
        : api(`/me/sessions/${encodeURIComponent(s.id)}`, "DELETE", undefined, headers),
    onSuccess: (_, s) => {
      if (s.current) location.assign("/");
      else client.invalidateQueries({ queryKey: ["/me/sessions"] });
    },
  });
  return (
    <section className="space-y-6">
      <h2>{t("navigation.security")}</h2>
      <section className="space-y-4 border-t pt-6">
        <div className="typeset">
          <h3 className="flex items-center gap-2">
            <IconLockAccess />
            {t("account.identity")}
          </h3>
        </div>
        <dl className="space-y-1 [&_dt]:mt-3 [&_dt]:text-sm [&_dt]:text-muted-foreground">
          <dt>{t("account.verifiedSchool")}</dt>
          <dd>{user && localized(user.schoolNameZh, user.schoolNameEn)}</dd>
          <dt>{t("account.privateName")}</dt>
          <dd>{user?.realName || t("account.noPrivateName")}</dd>
        </dl>
      </section>
      <section className="space-y-4 border-t pt-6">
        <div className="typeset">
          <h3 className="flex items-center gap-2">
            <IconDeviceLaptop />
            {t("account.sessions")}
          </h3>
        </div>
        {sessions.error ? (
          <ErrorNotice error={sessions.error} />
        ) : (
          sessions.data?.map((s) => (
            <div
              className="flex flex-wrap items-center justify-between gap-4 border-b py-4 text-sm [&_p]:max-w-prose [&_p]:break-all [&_p]:text-muted-foreground"
              key={s.id}
            >
              <div>
                <strong>{s.current ? t("account.currentDevice") : t("account.otherDevice")}</strong>
                <p>{s.userAgent}</p>
                <small>
                  {new Intl.DateTimeFormat(lang, {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Shanghai",
                  }).format(new Date(s.createdAt))}
                </small>
              </div>
              <Button
                variant="outline"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate(s)}
              >
                {s.current ? t("account.signOut") : t("account.revoke")}
              </Button>
            </div>
          ))
        )}
        {revoke.error && <ErrorNotice error={revoke.error} />}
      </section>
    </section>
  );
}
export function Forum() {
  const { t } = useLocale();
  return (
    <Page>
      <PageTitle title={t("navigation.forum")} />
      <div className="grid justify-items-center gap-3 border border-dashed px-4 py-10 text-center text-muted-foreground">
        <IconMessages size={36} />
        <h2>{t("account.forumHeading")}</h2>
        <p>{t("account.forumDescription")}</p>
        <a
          className="inline-flex items-center gap-1.5 text-sm text-foreground underline-offset-4 hover:underline"
          href="/competition"
        >
          {t("account.browseCompetitions")}
          <IconArrowRight size={16} />
        </a>
      </div>
    </Page>
  );
}
