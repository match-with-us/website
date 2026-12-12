import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { Directory } from "@/pages/Directory";
export const Route = createFileRoute("/competition/")({
  ...pageOptions,
  component: function Page() {
    return <Directory />;
  },
});
