import IconAdjustmentsHorizontal from "@tabler/icons-react/icons/IconAdjustmentsHorizontal";
import IconChevronRight from "@tabler/icons-react/icons/IconChevronRight";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { ActionLink, ErrorNotice, Loading, Page, PageTitle } from "@/components/common";
import { EventRows } from "@/components/EventRows";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type Dimension, useCompetitionPage, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
export function Directory() {
  const { localized, t } = useLocale();
  const router = useRouter();
  const search = useRouterState({ select: (s) => s.location.searchStr });
  const params = new URLSearchParams(search);
  const me = useMe();
  const dims = useResource<Dimension[]>("/tags");
  const list = useCompetitionPage(`/competitions?${params.toString()}`);
  function update(key: string, value: string) {
    const next = new URLSearchParams(search);
    if (key !== "page") next.delete("page");
    next.set(key, value);
    router.history.push(`/competition?${next.toString()}`);
  }
  const currentPage = list.data?.page || 1;
  return (
    <Page>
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
      <form
        className="flex items-center gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          update("q", String(new FormData(e.currentTarget).get("q") || "").trim());
        }}
      >
        <IconSearch size={20} />
        <Input
          aria-label={t("directory.searchLabel")}
          key={params.get("q")}
          name="q"
          defaultValue={params.get("q") || ""}
          placeholder={t("directory.searchPlaceholder")}
        />
        <Button type="submit">{t("directory.search")}</Button>
      </form>
      <div className="grid items-start gap-8 md:grid-cols-[12rem_minmax(0,1fr)]">
        <aside className="space-y-5 border-b pb-5 md:border-r md:border-b-0 md:pr-5">
          <header className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xl">
              <IconAdjustmentsHorizontal size={18} />
              {t("directory.filters")}
            </h2>
            <Button
              variant="link"
              size="sm"
              type="button"
              onClick={() => router.history.push("/competition")}
            >
              {t("directory.reset")}
            </Button>
          </header>
          {dims.error ? (
            <ErrorNotice error={dims.error} />
          ) : (
            dims.data?.map((d) => {
              const selected = params.has(d.key)
                ? (params.get(d.key) || "").split(",").filter(Boolean)
                : d.tags
                    .filter((tag) => d.key !== "status" || tag.key !== "ended")
                    .map((tag) => tag.key);
              return (
                <fieldset key={d.key} className="space-y-2">
                  <legend className="mb-2 text-sm font-semibold">
                    {localized(d.nameZh, d.nameEn)}
                  </legend>
                  {d.tags.map((tag) => (
                    <Label key={tag.key} htmlFor={`filter-${d.key}-${tag.key}`}>
                      <Checkbox
                        id={`filter-${d.key}-${tag.key}`}
                        checked={selected.includes(tag.key)}
                        onCheckedChange={(checked) =>
                          update(
                            d.key,
                            (checked
                              ? [...selected, tag.key]
                              : selected.filter((k) => k !== tag.key)
                            ).join(","),
                          )
                        }
                      />
                      {localized(tag.nameZh, tag.nameEn)}
                    </Label>
                  ))}
                </fieldset>
              );
            })
          )}
        </aside>
        <div className="min-w-0 space-y-3">
          <div className="text-sm text-muted-foreground" aria-live="polite">
            {list.data && t("directory.total", { count: list.data.total })}
          </div>
          {list.isPending ? (
            <Loading />
          ) : list.error ? (
            <ErrorNotice error={list.error} />
          ) : (
            <EventRows items={list.data.items} />
          )}
          {list.data && list.data.total > list.data.pageSize && (
            <nav
              className="flex flex-wrap items-center justify-center gap-3 pt-4 text-sm"
              aria-label={t("directory.pagination")}
            >
              <Button
                variant="outline"
                disabled={currentPage <= 1}
                onClick={() => update("page", String(currentPage - 1))}
              >
                {t("account.previous")}
              </Button>
              <span>
                {currentPage} / {Math.ceil(list.data.total / list.data.pageSize)}
              </span>
              <Button
                variant="outline"
                disabled={currentPage * list.data.pageSize >= list.data.total}
                onClick={() => update("page", String(currentPage + 1))}
              >
                {t("account.next")}
                <IconChevronRight />
              </Button>
            </nav>
          )}
        </div>
      </div>
    </Page>
  );
}
