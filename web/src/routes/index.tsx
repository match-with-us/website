import { createFileRoute } from "@tanstack/react-router";
import { pageOptions } from "@/lib/page";
import { Landing } from "@/pages/Home";

export const Route = createFileRoute("/")({ ...pageOptions, component: Home });
function Home() {
  const { today, canSignIn, resources } = Route.useLoaderData();
  return <Landing today={today} canSignIn={canSignIn} signedIn={!!resources["/viewer"].user} />;
}
