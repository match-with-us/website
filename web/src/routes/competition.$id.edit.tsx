import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { CompetitionForm } from "@/pages/CompetitionForm";
export const Route = createFileRoute("/competition/$id/edit")({
  ...pageOptions,
  component: function Page() {
    return <CompetitionForm id={Route.useParams().id} />;
  },
});
