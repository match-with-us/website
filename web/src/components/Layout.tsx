import {
  IconBrandGithub,
  IconDeviceDesktop,
  IconLanguage,
  IconLayoutDashboard,
  IconMenu2,
  IconMessages,
  IconMoon,
  IconShield,
  IconSun,
  IconTrophy,
  IconUser,
  IconX,
} from "@tabler/icons-react";
import { useRouterState } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
import { loginHref, type Site, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { ActionLink, Brand, ErrorNotice, Loading } from "./common";

const github = "https://github.com/match-with-us/website";
export function PreferencesControls({ language = false }: { language?: boolean }) {
  const { theme, setTheme, lang, setLang, t } = useLocale();
  if (language)
    return (
      <label className="select-icon">
        <IconLanguage size={18} />
        <select
          aria-label={t("语言", "Language")}
          value={lang}
          onChange={(e) => setLang(e.target.value as "zh-CN" | "en")}
        >
          <option value="en">English</option>
          <option value="zh-CN">简体中文</option>
        </select>
      </label>
    );
  const Icon = theme === "system" ? IconDeviceDesktop : theme === "dark" ? IconMoon : IconSun;
  return (
    <label className="theme-select" title={t("主题", "Theme")}>
      <Icon size={20} />
      <select
        aria-label={t("主题", "Theme")}
        value={theme}
        onChange={(e) => setTheme(e.target.value as typeof theme)}
      >
        <option value="system">{t("跟随系统", "System")}</option>
        <option value="light">{t("浅色", "Light")}</option>
        <option value="dark">{t("深色", "Dark")}</option>
      </select>
    </label>
  );
}
function Footer() {
  const { t } = useLocale();
  const site = useResource<Site>("/site");
  return (
    <footer className="footer">
      <Brand />
      <div className="footer-links">
        <a href="/privacy">{t("隐私说明", "Privacy")}</a>
        <a href="/terms">{t("服务条款", "Terms")}</a>
        <a href={github}>GitHub</a>
        {site.data?.socialLinks.map((link) => (
          <a key={link.url} href={link.url} target="_blank" rel="noreferrer">
            {link.label}
          </a>
        ))}
        <PreferencesControls language />
      </div>
    </footer>
  );
}
function Header() {
  const { t } = useLocale();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Brand />
        <nav className="anchor-nav" aria-label={t("首页章节", "Home sections")}>
          <a href="/#problem">{t("背景", "The problem")}</a>
          <a href="/#solution">{t("方案", "How it works")}</a>
          <a href="/#faq">{t("常见问题", "FAQ")}</a>
        </nav>
        <div className="tools">
          <a className="icon-link" href={github} aria-label="GitHub">
            <IconBrandGithub size={20} />
          </a>
          <PreferencesControls />
          <span className="header-browse">
            <ActionLink href="/competition">{t("浏览赛事", "Browse")}</ActionLink>
          </span>
          <ActionLink
            href={loginHref(
              typeof window === "undefined" ? "/" : location.pathname + location.search,
            )}
            primary
          >
            {t("登录", "Sign in")}
          </ActionLink>
        </div>
      </div>
    </header>
  );
}
function Sidebar({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const me = useMe().data?.user;
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const nav = [
    ["/", t("工作台", "Dashboard"), IconLayoutDashboard],
    ["/competition", t("赛事目录", "Competitions"), IconTrophy],
    ["/forum", t("论坛", "Forum"), IconMessages],
    ["/profile", t("个人资料", "Profile"), IconUser],
    ["/setting", t("安全设置", "Security"), IconShield],
  ] as const;
  return (
    <div className="workspace">
      <header className="mobile-shell">
        <Brand />
        <button
          type="button"
          aria-label={t("切换菜单", "Toggle menu")}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <IconX /> : <IconMenu2 />}
        </button>
      </header>
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Brand />
        <nav>
          {nav.map(([href, label, Icon]) => (
            <a
              key={href}
              aria-current={
                (href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined
              }
              href={href}
            >
              <Icon size={18} />
              {label}
            </a>
          ))}
        </nav>
        <div className="sidebar-base">
          <span className="avatar">{(me?.displayName || "?").slice(0, 1)}</span>
          <a href="/profile">{me?.displayName || t("完善资料", "Set up profile")}</a>
          <PreferencesControls />
        </div>
      </aside>
      <div className="workspace-body">
        <main id="main">{children}</main>
        <Footer />
      </div>
    </div>
  );
}
export function Layout({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const me = useMe();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const user = me.data?.user;
  const protectedPage =
    ["/forum", "/profile", "/setting", "/competition/new"].includes(path) || path.endsWith("/edit");
  const needsProfile = user && !user.complete && protectedPage && path !== "/profile";
  useEffect(() => {
    if (!me.isSuccess) return;
    if (protectedPage && !user) location.replace(loginHref(location.pathname + location.search));
    else if (needsProfile)
      location.replace(
        `/profile?returnTo=${encodeURIComponent(location.pathname + location.search)}`,
      );
  }, [protectedPage, user, needsProfile, me.isSuccess]);
  let view = children;
  if (protectedPage && (me.isPending || !user || needsProfile))
    view = me.error ? <ErrorNotice error={me.error} /> : <Loading />;
  return (
    <>
      <a className="skip" href="#main">
        {t("跳转到内容", "Skip to content")}
      </a>
      {user && path !== "/login" ? (
        <Sidebar>{view}</Sidebar>
      ) : (
        <>
          {path !== "/login" && <Header />}
          <main id="main">{view}</main>
          <Footer />
        </>
      )}
    </>
  );
}
