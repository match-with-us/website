import IconBrandGithub from "@tabler/icons-react/icons/IconBrandGithub";
import { Link, useRouterState } from "@tanstack/react-router";
import { lazy, type ReactNode, Suspense, useEffect } from "react";
import { loginHref, type Site, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { ActionLink, Brand, ErrorNotice, Loading } from "./common";
import { PreferencesControls } from "./PreferencesControls";
import { buttonVariants } from "./ui/button";

const Workspace = lazy(() => import("./Workspace"));
const github = "https://github.com/match-with-us/website";
function Footer() {
  const { t } = useLocale();
  const site = useResource<Site>("/site");
  return (
    <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 border-t px-5 py-6 lg:px-10">
      <Brand />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
        <Link to="/privacy">{t("navigation.privacy")}</Link>
        <Link to="/terms">{t("navigation.terms")}</Link>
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
    <header className="sticky top-0 z-20 border-b bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-5 lg:px-10">
        <Brand />
        <nav
          className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex"
          aria-label={t("navigation.homeSections")}
        >
          <a href="/#problem">{t("navigation.problem")}</a>
          <a href="/#solution">{t("navigation.solution")}</a>
          <a href="/#faq">{t("navigation.faq")}</a>
        </nav>
        <div className="flex items-center gap-2 md:gap-3">
          <span className="hidden sm:inline-flex">
            <a
              className={buttonVariants({
                variant: "ghost",
                size: "icon-sm",
              })}
              href={github}
              aria-label="GitHub"
            >
              <IconBrandGithub size={20} />
            </a>
          </span>
          <PreferencesControls />
          <span className="hidden sm:inline-flex">
            <ActionLink href="/competition">{t("navigation.browse")}</ActionLink>
          </span>
          <ActionLink
            size="sm"
            href={loginHref(
              typeof window === "undefined" ? "/" : location.pathname + location.search,
            )}
            primary
          >
            {t("navigation.signIn")}
          </ActionLink>
        </div>
      </div>
    </header>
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
  const skip = (
    <a
      className="sr-only z-50 bg-background p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      href="#main"
    >
      {t("navigation.skip")}
    </a>
  );
  if (path === "/login" || path === "/login/")
    return (
      <>
        {skip}
        <main id="main">{view}</main>
      </>
    );
  const content = (
    <>
      <main id="main" className="min-h-[65svh]">
        {view}
      </main>
      <Footer />
    </>
  );
  return (
    <>
      {skip}
      {user ? (
        <Suspense fallback={<Loading />}>
          <Workspace user={user}>{content}</Workspace>
        </Suspense>
      ) : (
        <>
          <Header />
          {content}
        </>
      )}
    </>
  );
}
