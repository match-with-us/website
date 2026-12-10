import { createFileRoute } from "@tanstack/react-router";
import { Policy } from "@/pages/Policy";
export const Route = createFileRoute("/privacy")({ component: Screen });
function Screen() {
  return <Policy kind="privacy" />;
}
