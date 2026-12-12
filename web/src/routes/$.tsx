import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";

export const Route = createFileRoute("/$")({
  ...pageOptions,
  component: function Page() {
    return null;
  },
});
