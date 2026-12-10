import { createFileRoute } from "@tanstack/react-router";
import { CompetitionForm } from "@/pages/CompetitionForm";
export const Route = createFileRoute("/competition_/$id_/edit")({ component: Screen });
function Screen() {
  return <CompetitionForm id={Route.useParams().id} />;
}
