import { createFileRoute } from "@tanstack/react-router";
import { Directory } from "@/pages/Directory";
export const Route = createFileRoute("/competition")({ component: Directory });
