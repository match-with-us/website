import { useQuery } from "@tanstack/react-query";
import type { components } from "@/api-schema";
import { nextStatusRefresh } from "./time";

type Data = components["schemas"];
export type User = Data["User"];
export type Viewer = Data["Viewer"];
export type Competition = Data["Competition"];
export type CompetitionInput = Data["CompetitionInput"];
export type Endpoint = Data["Endpoint"];
export type Status = Data["Status"];
export type Dimension = Data["Dimension"];
export type Session = Data["Session"];
export type Provider = Data["Provider"];
export type CalendarEvent = Data["CalendarEvent"];
export type CompetitionSummary = Data["CompetitionSummary"];
export type CompetitionPage = Data["CompetitionPage"];
export type Site = Data["Site"];
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    method,
    credentials: "same-origin",
    headers: body ? { ...headers, "Content-Type": "application/json" } : headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      typeof error?.error === "string" ? error.error : error?.message || response.statusText,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}
export function resourceKey(path: string) {
  const [pathname, search] = path.split("?");
  const params = new URLSearchParams(search);
  params.sort();
  return params.size ? `${pathname}?${params}` : pathname;
}
export function useResource<T>(path: string, refresh: boolean | ((data: T) => number) = false) {
  return useQuery({
    queryKey: [resourceKey(path)],
    queryFn: () => api<T>(path),
    refetchInterval:
      typeof refresh === "function"
        ? (q) => (q.state.data ? refresh(q.state.data) : false)
        : refresh
          ? 30000
          : false,
  });
}
export function pagePath(path: string, view: "dashboard" | "directory" = "directory") {
  const [base, search] = path.split("?");
  const query = new URLSearchParams(search);
  query.set("view", view);
  return `${base}?${query}`;
}
export function useCompetitionPage(path: string, view?: "dashboard" | "directory") {
  return useResource<Data["SummaryPage"]>(pagePath(path, view), (page) =>
    nextStatusRefresh(page.items),
  );
}
export function useMe() {
  return useResource<{ user: Viewer | null }>("/viewer");
}
export { safeReturnTo } from "./return";
export function loginHref(destination: string) {
  return `/login?returnTo=${encodeURIComponent(destination)}`;
}
