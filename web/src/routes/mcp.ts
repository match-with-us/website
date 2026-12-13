import { createFileRoute } from "@tanstack/react-router";
import { handleMcp } from "@/server/mcp";

function dispatch({ request }: { request: Request }) {
  return handleMcp(request);
}

export const Route = createFileRoute("/mcp")({
  server: { handlers: { GET: dispatch, POST: dispatch, DELETE: dispatch } },
});
