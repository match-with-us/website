import type { ParsedLocation } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import type { PageData } from "@/server/pages";

const fetchPage = createServerFn({ method: "GET" })
  .validator((url: string) => {
    if (
      typeof url !== "string" ||
      !url.startsWith("/") ||
      url.startsWith("//") ||
      url.includes("\\")
    )
      throw new Error("Invalid path");
    return url;
  })
  .handler(async ({ data }) => {
    const { loadPage } = await import("@/server/pages");
    return loadPage(data);
  });

export const pageOptions = {
  loaderDeps: ({ search }: { search: Record<string, unknown> }) => search,
  loader: ({ location }: { location: ParsedLocation }) =>
    fetchPage({ data: location.pathname + location.searchStr }),
  head: ({ loaderData: data }: { loaderData?: PageData }) =>
    data
      ? {
          meta: [
            { title: data.title },
            { name: "description", content: data.description },
            { property: "og:title", content: data.title },
            { property: "og:url", content: data.canonical },
            { property: "og:description", content: data.description },
            ...(data.noindex ? [{ name: "robots", content: "noindex" }] : []),
          ],
          links: [{ rel: "canonical", href: data.canonical }],
        }
      : {},
};
