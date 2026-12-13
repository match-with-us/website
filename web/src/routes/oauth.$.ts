import { createFileRoute } from "@tanstack/react-router";
import { handleOAuth } from "@/server/oauth";

function dispatch({ request }: { request: Request }) {
  return handleOAuth(request);
}
export const Route = createFileRoute("/oauth/$")({
  server: { handlers: { GET: dispatch, POST: dispatch, DELETE: dispatch } },
});
