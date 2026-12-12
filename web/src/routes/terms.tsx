import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { Policy } from "@/pages/Policy";
export const Route = createFileRoute("/terms")({
  ...pageOptions,
  component: function Page() {
    return <Policy kind="terms" />;
  },
});
