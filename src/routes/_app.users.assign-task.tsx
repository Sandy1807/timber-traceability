import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/users/assign-task")({
  head: () => ({ meta: [{ title: "Assign Field Task & Tag Quota — Timber Traceability" }] }),
  component: () => null,
});
