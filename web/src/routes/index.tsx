import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import Dashboard from "@/pages/Dashboard";
import { Landing } from "@/pages/Home";

export const Route = createFileRoute("/")({ ...pageOptions, component: Home });
function Home() {
  const data = Route.useLoaderData();
  const { user } = data.resources["/viewer"];
  return user?.complete ? (
    <Dashboard today={data.today} />
  ) : (
    <Landing today={data.today} canSignIn={data.canSignIn} />
  );
}
