import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/users/add-user")({
  head: () => ({ meta: [{ title: "Create Departmental User — Timber Traceability" }] }),
  component: () => null,
});
