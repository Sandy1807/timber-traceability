# Backend API Requirement — Delete Task

**Base URL (Staging):** `https://staging.evanya.in/backend`  
**Base URL (Production):** `https://evanya.in/backend`  
**Auth Header:** `Authorization: Bearer <ADMIN_TOKEN>`

---

## Delete Task *(Frontend already wired in `src/routes/_app.tasks.index.tsx`)*

- **Endpoint:** `DELETE /api/admin/tasks/:id`
- **Delete Condition (Status & Progress Validation):**
  - Task **sirf tab delete hona chahiye jab wo sirf Assigned state me ho** aur uspe koi kaam start na hua ho (e.g., `status` = `ASSIGNED` / `PENDING` aur linked `treeRecords` count = `0`, progress = `0%`).
  - Agar task **In Progress** me hai (`status` = `IN_PROGRESS` ya `COMPLETED`, ya us task par `treeRecords` / scans `> 0` ho chuke hain), to **delete allow na karein** aur `400` / `409` JSON error return karein.
- **Important Backend Behavior:**
  - `DELETE /api/admin/tasks/:id` route Express router aur CORS `Access-Control-Allow-Methods` me enabled hona chahiye.
  - Task not found par `404` JSON error return karein (`{ "success": false, "error": "Task not found" }`).
- **Expected Error Response when Task is In Progress (`400 Bad Request` or `409 Conflict`):**
  ```json
  {
    "success": false,
    "error": "Cannot delete task because it is already in progress"
  }
  ```
- **Expected Success Response (`200 OK` or `204 No Content`):**
  ```json
  {
    "success": true,
    "message": "Task deleted successfully"
  }
  ```
