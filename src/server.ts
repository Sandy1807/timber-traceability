import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { handleUsersWithTaskApi } from "./lib/api/users-with-task";
import { handleAdminUsersApi } from "./lib/api/admin-users";
import { handleAdminTasksApi } from "./lib/api/admin-tasks";
import { handleLocationsApi } from "./lib/api/locations";
import { handleSmsApi } from "./lib/api/sms";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);
      if (url.pathname === "/api/admin/users") {
        return await handleAdminUsersApi(request);
      }
      if (url.pathname === "/api/admin/users-with-task") {
        return await handleUsersWithTaskApi(request);
      }
      if (url.pathname === "/api/admin/tasks") {
        return await handleAdminTasksApi(request);
      }
      if (url.pathname === "/api/locations/states") {
        return await handleLocationsApi(request, "states");
      }
      if (url.pathname === "/api/locations/districts") {
        return await handleLocationsApi(request, "districts");
      }
      if (url.pathname === "/api/locations/assignment-areas") {
        return await handleLocationsApi(request, "assignment-areas");
      }
      if (url.pathname.startsWith("/api/admin/sms")) {
        return await handleSmsApi(request);
      }

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};

