import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { Forum } from "@/pages/Account";
export const Route = createFileRoute("/forum")({
  ...pageOptions,
  component: function Page() {
    return <Forum />;
  },
});
