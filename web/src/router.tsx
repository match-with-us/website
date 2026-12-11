import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { meQuery } from "./lib/api";
import { routeTree } from "./routeTree.gen";
export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 15_000 } },
  });
  if (typeof window !== "undefined") void queryClient.prefetchQuery(meQuery);
  return createRouter({ routeTree, context: { queryClient }, scrollRestoration: true });
}
declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
