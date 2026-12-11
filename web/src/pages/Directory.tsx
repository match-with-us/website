import IconAdjustmentsHorizontal from "@tabler/icons-react/icons/IconAdjustmentsHorizontal";
import IconPlus from "@tabler/icons-react/icons/IconPlus";
import IconSearch from "@tabler/icons-react/icons/IconSearch";
import { ActionLink, ErrorNotice, Loading, Page, PageTitle } from "@/components/common";
import { EventRows } from "@/components/EventRows";
import { TagFields } from "@/components/TagFields";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Dimension, useCompetitionPage, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { useURLSearch, visitQuery } from "@/lib/search";

type DirectorySlots = Partial<
  Record<"action" | "hiddenFields" | "filters" | "total" | "results" | "pagination", string>
>;
export function Directory({
  slots,
  searchValue,
}: {
  slots?: DirectorySlots;
  searchValue?: string;
} = {}) {
  const { t } = useLocale();
  const search = useURLSearch();
  const params = new URLSearchParams(search);
  const me = useMe();
  const dims = useResource<Dimension[]>("/tags");
  const list = useCompetitionPage(`/competitions?${params.toString()}`);
  function queryHref(key: string, value: string) {
    const next = new URLSearchParams(search);
    if (key !== "page") next.delete("page");
    next.set(key, value);
    return `/competition?${next.toString()}`;
  }
  const currentPage = list.data?.page || 1;
  return (
    <Page className="@container/directory">
      <PageTitle
        title={t("detail.directory")}
        description={t("directory.description")}
        action={
          slots?.action ??
          (me.data?.user?.complete && (
            <ActionLink href="/competition/new" primary>
              <IconPlus />
              {t("editor.create")}
            </ActionLink>
          ))
        }
      />
      <search>
        <form
          action="/competition"
          method="get"
          className="flex items-center gap-3 border bg-background px-3 focus-within:ring-2 focus-within:ring-ring"
          onSubmit={(e) => {
            e.preventDefault();
            visitQuery(queryHref("q", String(new FormData(e.currentTarget).get("q") || "").trim()));
          }}
        >
          <IconSearch size={20} />
          {slots?.hiddenFields ??
            Array.from(params)
              .filter(([key]) => key !== "q" && key !== "page")
              .map(([key, value], i) => (
                <input key={`${key}-${i}`} type="hidden" name={key} value={value} />
              ))}
          <Input
            type="search"
            enterKeyHint="search"
            className="border-0 focus-visible:border-0"
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault();
            }}
            aria-label={t("directory.searchLabel")}
            key={params.get("q")}
            name="q"
            defaultValue={searchValue ?? (params.get("q") || "")}
            placeholder={t("directory.searchPlaceholder")}
          />
        </form>
      </search>
      <div className="grid items-start gap-8 @2xl/directory:grid-cols-[minmax(10rem,1fr)_minmax(0,4fr)]">
        <aside className="space-y-5 border-b pb-5 @2xl/directory:border-r @2xl/directory:border-b-0 @2xl/directory:pr-5">
          <header className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xl">
              <IconAdjustmentsHorizontal size={18} />
              {t("directory.filters")}
            </h2>
            <a
              href="/competition"
              className={buttonVariants({ variant: "link", size: "sm" })}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                visitQuery("/competition");
              }}
            >
              {t("directory.reset")}
            </a>
          </header>
          {slots?.filters ??
            (dims.error ? (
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
                        (tag) =>
                          d.key !== "status" ||
                          tag.key !== "ended" ||
                          params.get("scope") === "authored",
                      )
                      .map((tag) => tag.key);
                return (
                  <TagFields
                    key={d.key}
                    dimension={d}
                    selected={selected}
                    onChange={(next) => visitQuery(queryHref(d.key, next.join(",")))}
                  />
                );
              })
            ))}
        </aside>
        <div className="min-w-0 space-y-3">
          <div className="text-sm text-foreground/80" aria-live="polite">
            {slots?.total ?? (list.data && t("directory.total", { count: list.data.total }))}
          </div>
          {slots?.results ??
            (list.isPending ? (
              <Loading />
            ) : list.error ? (
              <ErrorNotice error={list.error} />
            ) : (
              <EventRows items={list.data.items} />
            ))}
          {slots?.pagination ??
            (list.data && list.data.total > list.data.pageSize && (
              <nav
                className="flex flex-wrap items-center justify-center gap-3 pt-4 text-sm"
                aria-label={t("directory.pagination")}
              >
                {currentPage > 1 && (
                  <a
                    className={buttonVariants({ variant: "outline" })}
                    href={queryHref("page", String(currentPage - 1))}
                  >
                    {t("account.previous")}
                  </a>
                )}
                <span>
                  {currentPage} / {Math.ceil(list.data.total / list.data.pageSize)}
                </span>
                {currentPage * list.data.pageSize < list.data.total && (
                  <a
                    className={buttonVariants({ variant: "outline" })}
                    href={queryHref("page", String(currentPage + 1))}
                  >
                    {t("account.next")}
                  </a>
                )}
              </nav>
            ))}
        </div>
      </div>
    </Page>
  );
}
