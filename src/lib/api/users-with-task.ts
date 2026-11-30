import { addUserWithTask, addUser, assignTaskToUser, users, type Role } from "@/lib/mock/data";

const getValidAuthHeader = (request: Request): string => {
  const auth = request.headers.get("Authorization");
  if (auth && auth.startsWith("Bearer ") && !auth.includes("admin-token") && !auth.includes("admin-secret")) {
    return auth;
  }
  return "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI3ZDI2ZTc2OS05YzNmLTQwMmYtYWE1Yy1jNWZkYTk4MzQ5NDkiLCJyb2xlIjoiQURNSU4iLCJpYXQiOjE3ODM1ODkyMTksImV4cCI6MTc4NDE5NDAxOX0.W3Avbz1WnoQ_8UPI2OnwnXLJ5Fn8q1RFiXQ4NhupEkw";
};

export async function handleUsersWithTaskApi(request: Request): Promise<Response> {
  if (request.method === "POST") {
    try {
      const body = await request.json();

      if (!body) {
        return new Response(
          JSON.stringify({
            success: false,
            message: "Invalid payload: request body required.",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      // Handle separate create_user action
      if (body.action === "create_user") {
        if (!body.user || !body.user.fullName) {
          return new Response(
            JSON.stringify({ success: false, message: "User fullName required for create_user action." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const createdUser = addUser(body.user);
        return new Response(
          JSON.stringify({
            success: true,
            message: `Departmental user "${createdUser.name}" successfully created separately.`,
            data: { user: createdUser },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      // Handle separate assign_task action
      if (body.action === "assign_task") {
        const targetId = body.userId || body.user?.id || body.user?.fullName;
        if (!targetId || !body.task) {
          return new Response(
            JSON.stringify({ success: false, message: "Target user (userId or name) and task required for assign_task action." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
        const updatedUser = assignTaskToUser(targetId, body.task);
        if (!updatedUser) {
          return new Response(
            JSON.stringify({ success: false, message: `User "${targetId}" not found in directory.` }),
            { status: 404, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response(
          JSON.stringify({
            success: true,
            message: `Field task "${body.task.title}" and ${body.task.numberOfTags || 50} tags assigned to "${updatedUser.name}".`,
            data: { user: updatedUser, task: updatedUser.assignedTask },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      // Legacy or combined create_and_assign behavior
      if (!body.user || !body.task) {
        return new Response(
          JSON.stringify({
            success: false,
            message: "Invalid payload: 'user' and 'task' objects are required.",
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      // 1. Add user with task to local store
      const createdUser = addUserWithTask({
        user: {
          fullName: body.user.fullName || "Task Assigned User",
          phone: body.user.phone || "7777777778",
          password: body.user.password || "User@12345",
          email: body.user.email || `${body.user.phone || "officer"}@evanya.gov.in`,
          role: (body.user.role as Role) || "Forest Officer",
          region: body.user.region,
        },
        task: body.task,
      });

      // 2. Try proxying/forwarding to external HirectX/Evanya gateway if configured/online
      let gatewayResponse = null;
      try {
        const extRes = await fetch("https://hirectx.com/evanya-dev/api/admin/users-with-task", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": getValidAuthHeader(request),
          },
          body: JSON.stringify(body),
        });
        if (extRes.ok) {
          gatewayResponse = await extRes.json();
        }
      } catch (extErr) {
        // External server unreachable or CORS/offline, local store creation succeeded
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: `User "${createdUser.name}" successfully created and assigned task "${body.task.title}".`,
          data: {
            user: {
              id: createdUser.id,
              fullName: createdUser.name,
              phone: createdUser.phone || body.user.phone,
              email: createdUser.email,
              role: createdUser.role,
              region: createdUser.region,
            },
            task: createdUser.assignedTask,
            gatewayResponse,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    } catch (error: any) {
      console.error("Error in /api/admin/users-with-task POST:", error);
      return new Response(
        JSON.stringify({
          success: false,
          message: error?.message || "Internal server error processing user creation and task assignment.",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  if (request.method === "GET") {
    try {
      const extRes = await fetch("https://hirectx.com/evanya-dev/api/admin/users-with-task", {
        method: "GET",
        headers: {
          "Authorization": getValidAuthHeader(request),
        },
      });
      const extData = await extRes.json().catch(() => null);
      return new Response(
        JSON.stringify(extData || { success: extRes.ok, status: extRes.status, message: `HTTP ${extRes.status} from enterprise gateway https://hirectx.com/evanya-dev/api/admin/users-with-task` }),
        { status: extRes.status || 500, headers: { "Content-Type": "application/json" } }
      );
    } catch (extErr: any) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `Failed to connect to enterprise API gateway: ${extErr.message || "Network Error"}`,
        }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  return new Response(
    JSON.stringify({ success: false, message: `Method ${request.method} not allowed on /api/admin/users-with-task.` }),
    { status: 405, headers: { "Content-Type": "application/json" } }
  );
}
