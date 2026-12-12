import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import Dashboard from "@/pages/Dashboard";

export const Route = createFileRoute("/dashboard")({
  ...pageOptions,
  component: function Agenda() {
    return <Dashboard today={Route.useLoaderData().today} />;
  },
});
