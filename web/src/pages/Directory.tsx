import IconAdjustmentsHorizontal from "@tabler/icons-react/icons/IconAdjustmentsHorizontal";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ActionLink, AppLink, ErrorNotice, Loading, Page, PageTitle } from "@/components/common";
import { EventRows } from "@/components/EventRows";
import { TagFields } from "@/components/TagFields";
import { Button, buttonVariants } from "@/components/ui/button";
import { type Dimension, useCompetitionPage, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { useURLSearch } from "@/lib/search";

export function Directory() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const search = useURLSearch();
  const params = new URLSearchParams(search);
  const scope = params.get("scope");
  const [expanded, setExpanded] = useState(false);
  const me = useMe();
  const dims = useResource<Dimension[]>("/tags");
  const list = useCompetitionPage(`/competitions?${params}`);
  function href(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (key !== "page") next.delete("page");
    if (key === "q" && !value) next.delete(key);
    else next.set(key, value);
    return next.size ? `/competition?${next}` : "/competition";
  }
  const total = list.data?.total ?? 0;
  const current = list.data?.page ?? 1;
  const pages = Math.ceil(total / (list.data?.pageSize || 1));
  return (
    <Page className="@container/directory">
      <PageTitle
        title={t("detail.directory")}
        description={t("directory.description")}
        action={
          me.data?.user?.complete && (
            <ActionLink href="/competition/new" primary>
              <IconPlus />
              {t("editor.create")}
            </ActionLink>
          )
        }
      />
      <search>
        <form
          action="/competition"
          method="get"
          className="flex items-center gap-3 border bg-background pl-3 focus-within:ring-2 focus-within:ring-ring"
          onSubmit={(e) => {
            e.preventDefault();
            void navigate({
              href: href("q", String(new FormData(e.currentTarget).get("q") ?? "").trim()),
            });
          }}
        >
          {Array.from(params)
            .filter(([key]) => key !== "q" && key !== "page")
            .map(([key, value], i) => (
              <input type="hidden" name={key} value={value} key={key + i} />
            ))}
          <input
            type="search"
            name="q"
            key={params.get("q")}
            defaultValue={params.get("q") ?? ""}
            className="h-12 min-w-0 flex-1 bg-transparent outline-none"
            enterKeyHint="search"
            aria-label={t("directory.searchLabel")}
            placeholder={t("directory.searchPlaceholder")}
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault();
            }}
          />
          <button
            type="submit"
            className="inline-flex size-12 items-center justify-center border-l hover:bg-muted"
            aria-label={t("directory.search")}
          >
            <IconSearch size={20} />
          </button>
        </form>
      </search>
      <div className="grid items-start gap-6 @2xl/directory:grid-cols-[minmax(11rem,1fr)_minmax(0,4fr)]">
        <aside className="space-y-5 border-b pb-4 @2xl/directory:border-r @2xl/directory:border-b-0 @2xl/directory:pr-5">
          <header className="flex items-center justify-between gap-2">
            <h2 className="hidden items-center gap-2 text-xl @2xl/directory:flex">
              <IconAdjustmentsHorizontal size={18} />
              {t("directory.filters")}
            </h2>
            <Button
              aria-expanded={expanded}
              aria-controls="filters"
              className="@2xl/directory:hidden"
              variant="outline"
              onClick={() => setExpanded(!expanded)}
            >
              <IconAdjustmentsHorizontal />
              {t("directory.filters")}
            </Button>
            <AppLink
              href={scope ? `/competition?scope=${encodeURIComponent(scope)}` : "/competition"}
              className={buttonVariants({ variant: "link", size: "sm" })}
            >
              {t("directory.reset")}
            </AppLink>
          </header>
          <div
            id="filters"
            className={expanded ? "space-y-5" : "hidden space-y-5 @2xl/directory:block"}
          >
            {dims.error ? (
              <ErrorNotice error={dims.error} />
            ) : (
              dims.data?.map((d) => {
                const selected = params.has(d.key)
                  ? params
                      .getAll(d.key)
                      .flatMap((value) => value.split(","))
                      .filter(Boolean)
                  : d.tags
                      .filter(
                        (tag) => d.key !== "status" || tag.key !== "ended" || scope === "authored",
                      )
                      .map((tag) => tag.key);
                return (
                  <TagFields
                    key={d.key}
                    dimension={d}
                    selected={selected}
                    onChange={(next) =>
                      void navigate({ href: href(d.key, next.join(",")), resetScroll: false })
                    }
                  />
                );
              })
            )}
          </div>
        </aside>
        <div className="min-w-0 space-y-4">
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {list.data && t("directory.total", { count: total })}
          </p>
          {list.isPending ? (
            <Loading />
          ) : list.error ? (
            <ErrorNotice error={list.error} />
          ) : (
            <EventRows items={list.data.items} />
          )}
          {pages > 1 && (
            <nav
              aria-label={t("directory.pagination")}
              className="flex flex-wrap items-center justify-center gap-3 pt-4 text-sm"
            >
              {current > 1 && (
                <AppLink
                  href={href("page", String(current - 1))}
                  className={buttonVariants({ variant: "outline" })}
                >
                  {t("account.previous")}
                </AppLink>
              )}
              <span>
                {current} / {pages}
              </span>
              {current < pages && (
                <AppLink
                  href={href("page", String(current + 1))}
                  className={buttonVariants({ variant: "outline" })}
                >
                  {t("account.next")}
                </AppLink>
              )}
            </nav>
          )}
        </div>
      </div>
    </Page>
  );
}
