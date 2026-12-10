import { createFileRoute } from "@tanstack/react-router";
import { Profile } from "@/pages/Account";
export const Route = createFileRoute("/profile")({ component: Profile });
