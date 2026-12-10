import { createFileRoute } from "@tanstack/react-router";
import { Detail } from "@/pages/Detail";
export const Route = createFileRoute("/competition_/$id")({ component: Screen });
function Screen() {
  return <Detail id={Route.useParams().id} />;
}
