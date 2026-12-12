import { useLocation } from "@tanstack/react-router";

export function useURLSearch() {
  return useLocation({ select: (location) => location.searchStr });
}
export function usePath() {
  return useLocation({ select: (location) => location.pathname + location.searchStr });
}

// Keep the public query format, including repeated keys, empty facets and literal strings.
export function parseSearch(value: string) {
  const params = new URLSearchParams(value);
  return Object.fromEntries(
    Array.from(new Set(params.keys()), (key) => {
      const values = params.getAll(key);
      return [key, values.length === 1 ? values[0] : values];
    }),
  );
}
export function stringifySearch(search: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) params.append(key, String(item));
    }
  }
  return params.size ? `?${params}` : "";
}
