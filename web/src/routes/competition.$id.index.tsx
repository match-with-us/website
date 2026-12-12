import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { Detail } from "@/pages/Detail";
export const Route = createFileRoute("/competition/$id/")({
  ...pageOptions,
  component: function Page() {
    return <Detail id={Route.useParams().id} />;
  },
});
