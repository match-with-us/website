import { createFileRoute } from "@tanstack/react-router";
import { Login } from "@/pages/Account";
export const Route = createFileRoute("/login")({ component: Login });
