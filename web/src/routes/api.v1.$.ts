import { createFileRoute } from "@tanstack/react-router";
import { handleApi } from "@/server/api";

function dispatch({ request }: { request: Request }) {
  return handleApi(request);
}
export const Route = createFileRoute("/api/v1/$")({
  server: {
    handlers: { GET: dispatch, POST: dispatch, PUT: dispatch, PATCH: dispatch, DELETE: dispatch },
  },
});
