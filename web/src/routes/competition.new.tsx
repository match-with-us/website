import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { CompetitionForm } from "@/pages/CompetitionForm";
export const Route = createFileRoute("/competition/new")({
  ...pageOptions,
  component: function Page() {
    return <CompetitionForm creationKey={Route.useLoaderData().creationKey} />;
  },
});
