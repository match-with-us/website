import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { Login } from "@/pages/Login";
export const Route = createFileRoute("/login")({
  ...pageOptions,
  component: function Page() {
    return <Login />;
  },
});
