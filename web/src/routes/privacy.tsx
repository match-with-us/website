import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { Policy } from "@/pages/Policy";
export const Route = createFileRoute("/privacy")({
  ...pageOptions,
  component: function Page() {
    return <Policy kind="privacy" />;
  },
});
