import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

export function useURLSearch(initial = "") {
  return useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => initial,
  );
}

export function visitQuery(url: string) {
  window.history.pushState(null, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
