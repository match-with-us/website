import { createFileRoute } from "@tanstack/react-router";
import { Policy } from "@/pages/Policy";
export const Route = createFileRoute("/terms")({ component: Screen });
function Screen() {
  return <Policy kind="terms" />;
}
