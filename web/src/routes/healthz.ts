import { createFileRoute } from "@tanstack/react-router";
import { handleApi } from "@/server/api";
export const Route = createFileRoute("/healthz")({
  server: { handlers: { GET: ({ request }) => handleApi(request) } },
});
