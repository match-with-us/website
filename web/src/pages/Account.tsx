import {
  IconArrowRight,
  IconDeviceLaptop,
  IconLockAccess,
  IconMessages,
  IconSchool,
} from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Brand, ErrorNotice, Loading, PageTitle } from "@/components/common";
import { PreferencesControls } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  api,
  type Provider,
  type Session,
  safeReturnTo,
  type User,
  useCompetitionPage,
  useMe,
  useResource,
} from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { EventRows } from "./Directory";

function returnPath() {
  return safeReturnTo(new URLSearchParams(location.search).get("returnTo"));
}
export function Login() {
  const { t } = useLocale();
  const providers = useResource<Provider[]>("/auth/providers");
  const [school, setSchool] = useState("");
  const selected = school || providers.data?.[0]?.key;
  const me = useMe();
  useEffect(() => {
    const user = me.data?.user;
    if (user) {
      const dest = returnPath();
      location.replace(user.complete ? dest : `/profile?returnTo=${encodeURIComponent(dest)}`);
    }
  }, [me.data?.user]);
  return (
    <section className="login">
      <div className="login-main">
        <div className="login-head">
          <Brand />
          <PreferencesControls />
        </div>
        <div className="login-box">
          <IconSchool className="login-icon" size={36} stroke={1.4} />
          <h1>{t("校园账号登录", "University sign-in")}</h1>
          <p>
            {t(
              "选择你的学校，通过校园统一身份认证继续。",
              "Choose your university to continue with your campus account.",
            )}
          </p>
          {typeof window !== "undefined" && new URLSearchParams(location.search).has("error") && (
            <p className="error" role="alert">
              {t(
                "校园授权未完成，可再次选择学校登录。",
                "University sign-in was interrupted. Choose your university to try again.",
              )}
            </p>
          )}
          {providers.error ? (
            <ErrorNotice error={providers.error} />
          ) : providers.isPending ? (
            <Loading />
          ) : providers.data.length === 0 ? (
            <p className="notice">
              {t("暂时没有已接入的学校。", "No universities are configured yet.")}
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (selected)
                  location.assign(
                    "/api/v1/auth/login/" +
                      encodeURIComponent(selected) +
                      "?returnTo=" +
                      encodeURIComponent(returnPath()),
                  );
              }}
            >
              <div className="field">
                <label htmlFor="login-school">{t("学校", "University")}</label>
                <select
                  id="login-school"
                  value={selected}
                  onChange={(e) => setSchool(e.target.value)}
                >
                  {providers.data.map((p) => (
                    <option key={p.key} value={p.key}>
                      {t(p.nameZh, p.nameEn)}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit">
                {t("使用校园账号继续", "Continue with university")}
                <IconArrowRight />
              </Button>
            </form>
          )}
          <a className="back" href="/competition">
            {t("继续浏览赛事", "Continue browsing")}
          </a>
        </div>
      </div>
      <div className="login-cover" aria-hidden="true">
        <div className="poster-grid" />
        <div className="poster-orbit" />
        <div className="poster-type">
          Match
          <br />
          with Us<span>.</span>
        </div>
      </div>
    </section>
  );
}
function ProfileForm({ user }: { user: User }) {
  const { t } = useLocale();
  const query = useQueryClient();
  const [success, setSuccess] = useState(false);
  const save = useMutation({
    mutationFn: (body: { username: string; displayName: string; showSchool: boolean }) =>
      api<{ user: User }>("/me", "PATCH", body),
    onSuccess: async (data) => {
      query.setQueryData(["/me"], data);
      const destination = new URLSearchParams(location.search).get("returnTo");
      if (destination || !user.complete) {
        location.assign(returnPath());
        return;
      }
      await query.invalidateQueries();
      setSuccess(true);
    },
  });
  return (
    <form
      className="account-form"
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
      <label htmlFor="username">
        {t("用户名", "Username")}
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
      </label>
      <small id="handle-help">
        {t(
          "3–32 位小写英文字母、数字或下划线。",
          "3–32 lowercase letters, numbers or underscores.",
        )}
      </small>
      <label htmlFor="displayName">
        {t("显示名称", "Display name")}
        <Input
          autoComplete="nickname"
          id="displayName"
          name="displayName"
          maxLength={80}
          defaultValue={user.displayName || ""}
          required
        />
      </label>
      <label className="checkline">
        <input name="showSchool" type="checkbox" defaultChecked={user.showSchool} />
        {t("在公开署名中显示学校", "Show my university on public listings")}
      </label>
      {success && <p role="status">{t("个人资料已保存。", "Profile saved.")}</p>}
      {save.error && <ErrorNotice error={save.error} />}
      <Button type="submit" disabled={save.isPending}>
        {t("保存资料", "Save profile")}
      </Button>
    </form>
  );
}
function Publications() {
  const { t } = useLocale();
  const [page, setPage] = useState(1);
  const q = useCompetitionPage(`/competitions?scope=authored&page=${page}`);
  return (
    <section className="publications">
      <h2>{t("我的发布", "My publications")}</h2>
      {q.data ? (
        <>
          <EventRows items={q.data.items} />
          {q.data.total > q.data.pageSize && (
            <div className="pagination">
              <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
                {t("上一页", "Previous")}
              </Button>
              <Button
                disabled={page * q.data.pageSize >= q.data.total}
                onClick={() => setPage(page + 1)}
              >
                {t("下一页", "Next")}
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
  const user = useMe().data?.user;
  return (
    <div className="page">
      <PageTitle
        title={t("个人资料", "Profile")}
        description={
          user?.complete
            ? t("管理你的公开署名与学校显示设置。", "Manage your byline and university visibility.")
            : t(
                "设置用户名和显示名称，即可发布或关注赛事。",
                "Choose a username and display name to publish or follow competitions.",
              )
        }
      />
      {user && <ProfileForm user={user} />} {user?.complete && <Publications />}
    </div>
  );
}
export function Security() {
  const { t, lang } = useLocale();
  const user = useMe().data?.user;
  const sessions = useResource<Session[]>("/me/sessions");
  const client = useQueryClient();
  const revoke = useMutation({
    mutationFn: (s: Session) =>
      s.current
        ? api("/auth/logout", "POST")
        : api(`/me/sessions/${encodeURIComponent(s.id)}`, "DELETE"),
    onSuccess: (_, s) => {
      if (s.current) location.assign("/");
      else client.invalidateQueries({ queryKey: ["/me/sessions"] });
    },
  });
  return (
    <div className="page">
      <PageTitle title={t("安全设置", "Security")} />
      <section className="settings-section">
        <h2>
          <IconLockAccess />
          {t("校园身份", "University identity")}
        </h2>
        <dl>
          <dt>{t("已验证学校", "Verified university")}</dt>
          <dd>{user && t(user.schoolNameZh, user.schoolNameEn)}</dd>
          <dt>{t("校方实名（仅本人可见）", "University name record (private)")}</dt>
          <dd>{user?.realName || t("学校未提供", "Not provided by your university")}</dd>
        </dl>
      </section>
      <section className="settings-section">
        <h2>
          <IconDeviceLaptop />
          {t("登录会话", "Signed-in sessions")}
        </h2>
        {sessions.error ? (
          <ErrorNotice error={sessions.error} />
        ) : (
          sessions.data?.map((s) => (
            <div className="session" key={s.id}>
              <div>
                <strong>
                  {s.current ? t("当前设备", "Current device") : t("其他设备", "Other device")}
                </strong>
                <p>{s.userAgent}</p>
                <small>
                  {new Intl.DateTimeFormat(lang, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(s.createdAt))}
                </small>
              </div>
              <Button
                variant="outline"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate(s)}
              >
                {s.current ? t("退出登录", "Sign out") : t("撤销会话", "Revoke session")}
              </Button>
            </div>
          ))
        )}
        {revoke.error && <ErrorNotice error={revoke.error} />}
      </section>
    </div>
  );
}
export function Forum() {
  const { t } = useLocale();
  return (
    <div className="page">
      <PageTitle title={t("论坛", "Forum")} />
      <div className="empty">
        <IconMessages size={36} />
        <h2>{t("讨论区筹备中", "Discussion space coming soon")}</h2>
        <p>
          {t(
            "赛事目录和个人关注已开放。",
            "Explore the directory and follow competitions while the forum is in development.",
          )}
        </p>
        <a className="inline-link" href="/competition">
          {t("浏览赛事", "Browse competitions")}
          <IconArrowRight size={16} />
        </a>
      </div>
    </div>
  );
}
