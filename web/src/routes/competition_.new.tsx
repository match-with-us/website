import { createFileRoute } from "@tanstack/react-router";
import { CompetitionForm } from "@/pages/CompetitionForm";
export const Route = createFileRoute("/competition_/new")({ component: CompetitionForm });
