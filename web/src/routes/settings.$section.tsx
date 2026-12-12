import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { Settings } from "@/pages/Settings";
export const Route = createFileRoute("/settings/$section")({
  ...pageOptions,
  component: function Page() {
    return (
      <Settings section={Route.useParams().section as "profile" | "security" | "preferences"} />
    );
  },
});
