import { createFileRoute } from "@tanstack/react-router";
import { handleOAuth } from "@/server/oauth";

export const Route = createFileRoute("/.well-known/$")({
  server: { handlers: { GET: ({ request }) => handleOAuth(request) } },
});
