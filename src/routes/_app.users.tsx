import { API_BASE_URL } from "@/lib/api-client";
import { resolveAuthorityTypeForArea } from "@/lib/api/locations-admin";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Textarea } from "@/components/ui/textarea";
import { type Role, type User } from "@/lib/mock/data";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Plus,
  ArrowLeft,
  Users,
  UserCheck,
  ClipboardList,
  ShieldAlert,
  Search,
  Loader2,
  Trees,
  MapPin,
  Phone,
  Lock,
  Tag,
  Radio,
  UserPlus,
  Layers,
  ChevronsUpDown,
  Check,
  KeyRound,
  Eye,
  EyeOff,
  ExternalLink,
} from "lucide-react";

export const Route = createFileRoute("/_app/users")({
  head: () => ({ meta: [{ title: "User Management & Task Assignment — Timber Traceability" }] }),
  component: UsersPage,
});

const DEPARTMENTAL_ROLES: { value: Role; label: string; colorClass: string }[] = [
  { value: "Forest Officer", label: "Forest Officer (Field Operations)", colorClass: "text-emerald-700" },
  { value: "Inspector", label: "Inspector (Field Verification)", colorClass: "text-teal-700" },
  { value: "Forest Administrator", label: "Forest Administrator (Division Level)", colorClass: "text-blue-700" },
  { value: "ADMIN", label: "ADMIN (System Administrator)", colorClass: "text-amber-600" },
  { value: "USER", label: "USER (Field Personnel)", colorClass: "text-foreground" },
];

interface LocationState {
  id: string;
  name: string;
  code: string;
  lgdCode: string;
  isActive: boolean;
}

interface LocationDistrict {
  id: string;
  name: string;
  code: string;
  lgdCode: string;
  stateId: string;
  isActive: boolean;
}

interface LocationAssignmentArea {
  id: string;
  name: string;
  type: string;
  stateId: string;
  districtId: string;
  parentId?: string | null;
}

function UsersPage() {
  const [list, setList] = useState<User[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "create_user" | "assign_task">("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("All");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter, itemsPerPage]);

  const handleViewChange = (mode: "list" | "create_user" | "assign_task", isEdit = false) => {
    setViewMode(mode);
    if (mode === "create_user" && !isEdit) {
      // Clear data for a new user
      setFullName("");
      setPhone("");
      setPassword("");
      setUserRole("");
      setUserRegion("");
      setAccountActive(true);
      setSelectedUserId("");
    } else if (mode === "list") {
      // Clear data when returning to list to avoid stale data
      setFullName("");
      setPhone("");
      setPassword("");
      setUserRole("");
      setUserRegion("");
      setSelectedUserId("");
    }

    if (typeof window !== "undefined") {
      if (mode === "create_user") {
        window.history.pushState({ viewMode: "create_user" }, "", "/users/add-user");
      } else if (mode === "assign_task") {
        window.history.pushState({ viewMode: "assign_task" }, "", "/users/assign-task");
      } else {
        window.history.pushState({ viewMode: "list" }, "", "/users");
      }
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const syncPath = () => {
        const p = window.location.pathname;
        if (p.includes("/add-user") || p.includes("/create-user") || p.includes("/create")) {
          setViewMode("create_user");
        } else if (p.includes("/assign-task") || p.includes("/assign")) {
          setViewMode("assign_task");
        } else if (p === "/users" || p === "/users/") {
          setViewMode("list");
        }
      };
      syncPath();
      window.addEventListener("popstate", syncPath);
      return () => window.removeEventListener("popstate", syncPath);
    }
  }, []);

  // Separate User Profile creation states
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [userRole, setUserRole] = useState<Role>("");
  const [userRegion, setUserRegion] = useState("");
  const [accountActive, setAccountActive] = useState(true);

  // Separate Task & Tag Quota assignment states
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskType, setTaskType] = useState("");
  const [authorityType, setAuthorityType] = useState("FOREST_DEPARTMENT");
  const [stateId, setStateId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [assignmentAreaId, setAssignmentAreaId] = useState("");
  const [numberOfTrees, setNumberOfTrees] = useState<number | "">("");

  // Tag Quota allocation states (sath me usko kitne tag assign karna h wo bhi do)
  const [numberOfTags, setNumberOfTags] = useState(50);
  const [tagType, setTagType] = useState<"UHF" | "RFID" | "QR">("UHF");
  const [tagBatchRange, setTagBatchRange] = useState("TAG-2026-80001 to TAG-2026-80050");

  // Location API states (APi se data fetch kar ke ye sab me dikhao)
  const [statesList, setStatesList] = useState<LocationState[]>([]);
  const [districtsList, setDistrictsList] = useState<LocationDistrict[]>([]);
  const [assignmentAreasList, setAssignmentAreasList] = useState<LocationAssignmentArea[]>([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingAreas, setLoadingAreas] = useState(false);
  const [allDivisions, setAllDivisions] = useState<LocationAssignmentArea[]>([]);
  const [openDivisionCombo, setOpenDivisionCombo] = useState(false);
  const [openRoleCombo, setOpenRoleCombo] = useState(false);
  const [manualLocationMode, setManualLocationMode] = useState(false);

  const filteredUsers = list.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.phone && u.phone.includes(searchQuery)) ||
      (u.assignedTask?.title && u.assignedTask.title.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (u.assignedTask?.tagBatchRange && u.assignedTask.tagBatchRange.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesRole = roleFilter === "All" || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const paginatedUsers = filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const totalUsers = list.length;
  const activeOfficers = list.filter((u) => u.active && (u.role === "Forest Officer" || u.role === "Inspector")).length;
  const assignedTasksCount = list.filter((u) => u.assignedTask).length;
  const totalAllocatedTags = list.reduce((acc, u) => acc + (u.assignedTask?.numberOfTags ?? (u.assignedTask ? 50 : 0)), 0);


  const getAuthToken = () => {
    try {
      const sessionToken = JSON.parse(localStorage.getItem("tts.session") || "{}")?.token;
      if (sessionToken) return sessionToken;
    } catch { }
    return (
      localStorage.getItem("adminToken") ||
      localStorage.getItem("token") ||
      ""
    );
  };

  const fetchStatesFromApi = async () => {
    setLoadingStates(true);
    try {
      const extRes = await fetch(`${API_BASE_URL}/api/locations/states`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${getAuthToken()}`,
          "Content-Type": "application/json",
        },
      });
      if (extRes.ok) {
        const data = await extRes.json();
        if (data?.success && Array.isArray(data.data)) {
          setStatesList(data.data);
        }
      }
    } catch (err) {
      console.error("Failed to fetch states:", err);
    } finally {
      setLoadingStates(false);
    }
  };

  const fetchDistrictsFromApi = async (sId: string) => {
    if (!sId) return;
    setLoadingDistricts(true);
    try {
      const extRes = await fetch(`${API_BASE_URL}/api/locations/districts?stateId=${sId}`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${getAuthToken()}`,
          "Content-Type": "application/json",
        },
      });
      if (extRes.ok) {
        const data = await extRes.json();
        if (data?.success && Array.isArray(data.data)) {
          setDistrictsList(data.data);
          if (districtId && !data.data.some((d: any) => d.id === districtId)) {
            setDistrictId("");
          }
        }
      }
    } catch (err) {
      console.error("Failed to fetch districts:", err);
    } finally {
      setLoadingDistricts(false);
    }
  };

  const fetchAssignmentAreasFromApi = async (sId: string, dId: string) => {
    if (!sId || !dId) return;
    setLoadingAreas(true);
    try {
      const params = new URLSearchParams({ stateId: sId, districtId: dId });
      const extRes = await fetch(`${API_BASE_URL}/api/locations/assignment-areas?${params.toString()}`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${getAuthToken()}`,
          "Content-Type": "application/json",
        },
      });
      if (extRes.ok) {
        const data = await extRes.json();
        if (data?.success && Array.isArray(data.data)) {
          setAssignmentAreasList(data.data);
          if (assignmentAreaId && !data.data.some((a: any) => a.id === assignmentAreaId)) {
            setAssignmentAreaId("");
          }
        }
      }
    } catch (err) {
      console.error("Failed to fetch assignment areas:", err);
    } finally {
      setLoadingAreas(false);
    }
  };

  useEffect(() => {
    fetchStatesFromApi();

    // Fetch all divisions for auto-suggestion
    const fetchAllDivisions = async () => {
      try {
        const extRes = await fetch(`${API_BASE_URL}/api/locations/assignment-areas`, {
          headers: { "Authorization": `Bearer ${getAuthToken()}` }
        });
        if (extRes.ok) {
          const data = await extRes.json();
          if (data?.success) setAllDivisions(data.data || []);
        }
      } catch (err) { }
    };
    fetchAllDivisions();
  }, []);

  useEffect(() => {
    if (stateId) {
      fetchDistrictsFromApi(stateId);
    } else {
      setDistrictsList([]);
      setAssignmentAreasList([]);
    }
  }, [stateId]);

  useEffect(() => {
    if (stateId && districtId) {
      fetchAssignmentAreasFromApi(stateId, districtId);
    } else {
      setAssignmentAreasList([]);
    }
  }, [stateId, districtId]);

  const fetchUsersWithTaskFromApi = async () => {
    try {
      const headers = {
        "Authorization": `Bearer ${getAuthToken()}`,
        "Content-Type": "application/json",
      };

      const [usersRes, tasksRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/users`, { method: "GET", headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/admin/tasks`, { method: "GET", headers }).catch(() => null),
      ]);

      let data: any = null;
      const resOk = Boolean(usersRes?.ok);
      if (usersRes) {
        data = await usersRes.json().catch(() => null);
      }

      const allTasks: any[] = [];
      if (tasksRes?.ok) {
        const tasksData = await tasksRes.json().catch(() => null);
        const firstPage = tasksData?.tasks || tasksData?.data || (Array.isArray(tasksData) ? tasksData : []);
        if (Array.isArray(firstPage)) allTasks.push(...firstPage);

        const totalPages = Number(
          tasksData?.pagination?.totalPages ?? tasksData?.meta?.totalPages ?? tasksData?.totalPages ?? 1,
        );
        if (Number.isFinite(totalPages) && totalPages > 1) {
          const extraPages = await Promise.all(
            Array.from({ length: Math.min(totalPages - 1, 20) }, (_, idx) => idx + 2).map(async (page) => {
              try {
                const res = await fetch(`${API_BASE_URL}/api/admin/tasks?page=${page}`, { method: "GET", headers });
                if (!res.ok) return [];
                const json = await res.json().catch(() => null);
                const listItems = json?.tasks || json?.data || (Array.isArray(json) ? json : []);
                return Array.isArray(listItems) ? listItems : [];
              } catch {
                return [];
              }
            }),
          );
          for (const pageItems of extraPages) allTasks.push(...pageItems);
        }
      }

      const tasksByUserId = new Map<string, any[]>();
      for (const task of allTasks) {
        const uid = task?.assignedToId || task?.assignedTo?.id || task?.userId;
        if (typeof uid !== "string" || !uid) continue;
        const arr = tasksByUserId.get(uid);
        if (arr) arr.push(task);
        else tasksByUserId.set(uid, [task]);
      }

      const rawList = data?.users || data?.data || (Array.isArray(data) ? data : null);
      if (resOk && (data?.success || rawList) && Array.isArray(rawList)) {
        const mapped: User[] = rawList.filter((u) => typeof u?.id === "string" && u.id).map((u: any) => {
          const userTasks = (tasksByUserId.get(u.id) || []).slice().sort((a, b) => {
            const ta = new Date(a?.createdAt || a?.assignedAt || 0).getTime() || 0;
            const tb = new Date(b?.createdAt || b?.assignedAt || 0).getTime() || 0;
            return tb - ta;
          });
          const activeTask =
            userTasks.find((t) => String(t?.status || "").toUpperCase() !== "COMPLETED") || userTasks[0];
          const rawAssigned = u.assignedTask || u.task || (Array.isArray(u.tasks) ? u.tasks[0] : null);
          const resolvedTaskSource = rawAssigned || activeTask;

          const totalTreesForUser = userTasks.reduce(
            (sum, t) => sum + Number(t?.targetCount ?? t?.numberOfTrees ?? t?.totalTrees ?? 0),
            0,
          );
          const totalTagsForUser = userTasks.reduce(
            (sum, t) => sum + Number(t?.numberOfTags ?? t?.tagQuota ?? t?.targetCount ?? t?.numberOfTrees ?? 0),
            0,
          );

          const assignedTask = resolvedTaskSource
            ? {
                id: resolvedTaskSource.id,
                title: resolvedTaskSource.title || "Assigned Mission",
                description: resolvedTaskSource.description || "",
                authorityType: resolvedTaskSource.authorityType || "FOREST_DEPARTMENT",
                stateId: resolvedTaskSource.stateId || resolvedTaskSource.area?.stateId || "",
                districtId: resolvedTaskSource.districtId || resolvedTaskSource.area?.districtId || "",
                assignmentAreaId: resolvedTaskSource.assignmentAreaId || resolvedTaskSource.area?.id || "",
                numberOfTrees:
                  userTasks.length > 1
                    ? totalTreesForUser
                    : Number(
                        resolvedTaskSource.targetCount ??
                          resolvedTaskSource.numberOfTrees ??
                          resolvedTaskSource.totalTrees ??
                          0,
                      ),
                numberOfTags:
                  userTasks.length > 1
                    ? totalTagsForUser
                    : Number(
                        resolvedTaskSource.numberOfTags ??
                          resolvedTaskSource.tagQuota ??
                          resolvedTaskSource.targetCount ??
                          resolvedTaskSource.numberOfTrees ??
                          0,
                      ),
                tagType: resolvedTaskSource.tagType || "UHF",
                tagBatchRange: resolvedTaskSource.tagBatchRange || "",
                assignedAt: resolvedTaskSource.createdAt || resolvedTaskSource.assignedAt,
              }
            : undefined;

          return {
            id: u.id,
            name: u.fullName || u.name || "Unknown User",
            email: u.email || `${(u.phone || "user").replace(/[^0-9a-z]/gi, "")}@evanya.gov.in`,
            phone: u.phone || "N/A",
            role: u.role || "USER",
            active: u.active ?? true,
            region: u.region || resolvedTaskSource?.area?.name || resolvedTaskSource?.region || "—",
            assignedTask,
            ...(userTasks.length > 0 ? { assignedTasksCount: userTasks.length } : {}),
          } as User;
        });
        setList(mapped);
      } else {
        setList([]);
        toast.error("Unable to load officers from the backend.");
      }
    } catch (err: any) {
      console.error("GET API error:", err);
      setList([]);
      toast.error("Unable to load officers from the backend.");
    }
  };

  useEffect(() => {
    fetchUsersWithTaskFromApi();
  }, []);

  // Handler 1: Separate User Creation (Independent Profile - Dedicated Login Credentials)
  const handleCreateUserSeparately = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) {
      return toast.error("Please fill in full name and user name.");
    }
    if (!selectedUserId && !password.trim()) {
      return toast.error("Please provide an initial login password.");
    }
    if (!userRole) {
      return toast.error("Please select a departmental role.");
    }
    if (!userRegion) {
      return toast.error("Please select an assigned forest division.");
    }

    setLoading(true);
    const payload: any = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      role: userRole,
      region: userRegion,
      active: accountActive,
    };
    if (password.trim()) payload.password = password.trim();
    if (selectedUserId) payload.id = selectedUserId;

    try {
      let data: any = null;
      let resOk = false;

      // Primary external endpoint
      try {
        const extRes = await fetch(
          selectedUserId ? `${API_BASE_URL}/api/admin/users/${selectedUserId}` : `${API_BASE_URL}/api/admin/users`,
          {
            method: selectedUserId ? "PATCH" : "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${getAuthToken()}`,
            },
            body: JSON.stringify(payload),
          }
        );
        if (extRes.ok || extRes.status === 201) {
          data = await extRes.json();
          resOk = true;
        }
      } catch (extErr) { }

      if (!resOk || data?.success === false) {
        throw new Error("The backend did not confirm the officer change.");
      }

      // Update local state after the backend succeeds
      if (selectedUserId) {
        setList((prev) =>
          prev.map((u) =>
            u.id === selectedUserId
              ? {
                ...u,
                name: payload.fullName,
                phone: payload.phone,
                role: payload.role,
                region: payload.region,
                active: payload.active,
              }
              : u
          )
        );
        toast.success(data?.message || `Officer "${fullName}" profile updated successfully.`);
      } else {
        await fetchUsersWithTaskFromApi();
        toast.success(data?.message || `Departmental User "${fullName}" created successfully.`);
      }

      handleViewChange("list");
    } catch (err) {
      console.error("API error:", err);
      toast.error(`Error saving officer "${fullName}".`);
      handleViewChange("list");
    } finally {
      setLoading(false);
    }
  };

  // Compute Google Maps Link and formatted location
  const getComputedLocation = () => {
    const stateObj = statesList.find((s) => s.id === stateId);
    const districtObj = districtsList.find((d) => d.id === districtId);
    const areaObj = assignmentAreasList.find((a) => a.id === assignmentAreaId);

    const stateName = stateObj?.name || (stateId && stateId !== "none" ? stateId : "");
    const districtName = districtObj?.name || (districtId && districtId !== "none" ? districtId : "");
    const areaName = areaObj?.name || (assignmentAreaId && assignmentAreaId !== "none" ? assignmentAreaId : "");

    const lat = 30.3165;
    const lng = 78.0322;
    const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
    const locationParts = [areaName, districtName, stateName].filter(Boolean);
    const locationLabel = locationParts.length > 0 ? locationParts.join(", ") : "Select State, District, and Area";

    return { stateName, districtName, areaName, lat, lng, mapsUrl, locationLabel };
  };

  // Handler 2: Separate Task & Tag Quota Assignment (task alag assign karo sath me usko kitne tag assign karna h wo bhi do)
  const handleAssignTaskSeparately = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error("Please select a user to assign task.");
      return;
    }
    if (!taskTitle) {
      toast.error("Please provide a task title.");
      return;
    }
    if (!taskType) {
      toast.error("Please select an Execution Type.");
      return;
    }
    if (!stateId || !districtId || !assignmentAreaId) {
      toast.error("Please select State, District, and Area.");
      return;
    }

    setLoading(true);
    try {
      const selectedArea =
        assignmentAreasList.find((a) => a.id === assignmentAreaId) ||
        allDivisions.find((a) => a.id === assignmentAreaId);
      const resolvedAuthorityType = resolveAuthorityTypeForArea(selectedArea?.type, authorityType);

      const payload = {
        userId: selectedUserId,
        assignedToId: selectedUserId,
        title: taskTitle,
        description: taskDescription || "No description provided",
        type: taskType,
        authorityType: resolvedAuthorityType,
        stateId: stateId || "UK-01",
        districtId: districtId || "DDN-01",
        assignmentAreaId: assignmentAreaId || "DIV-01",
        numberOfTrees: Number(numberOfTrees) || 10,
        numberOfTags: Number(numberOfTrees),
        tagType,
        tagBatchRange: tagBatchRange || "TAG-2026-80001 to TAG-2026-80050",
      };

      let resOk = false;
      let data: any = null;

      try {
        const extRes = await fetch(`${API_BASE_URL}/api/admin/tasks`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${getAuthToken()}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        if (extRes.ok || extRes.status === 201) {
          data = await extRes.json();
          resOk = true;
        } else {
          try {
            data = await extRes.json();
          } catch { }
        }
      } catch (extErr) {
        console.error("Error calling HirectX API /api/admin/tasks:", extErr);
      }

      if (!resOk || data?.success === false) {
        throw new Error(data?.error || data?.message || "The backend did not confirm the task assignment.");
      }

      const taskId = data?.data?.task?.id ?? data?.task?.id;
      const assignedTaskObj = {
        id: typeof taskId === "string" ? taskId : undefined,
        title: payload.title,
        description: payload.description,
        status: "PENDING" as const,
        assignedAt: new Date().toISOString(),
        type: payload.type,
        authorityType: payload.authorityType,
        stateId: payload.stateId,
        districtId: payload.districtId,
        assignmentAreaId: payload.assignmentAreaId,
        numberOfTrees: payload.numberOfTrees,
        numberOfTags: payload.numberOfTags,
        tagType: payload.tagType,
        tagBatchRange: payload.tagBatchRange,
      };

      setList((prev) =>
        prev.map((u) => {
          if (u.id === selectedUserId) {
            return {
              ...u,
              assignedTask: assignedTaskObj,
            };
          }
          return u;
        })
      );

      toast.success(`Assigned task "${taskTitle}" (${payload.type}) to selected officer!`);
      await fetchUsersWithTaskFromApi();
      handleViewChange("list");
    } catch (err) {
      console.error("API error:", err);
      await fetchUsersWithTaskFromApi();
      toast.error(`Failed to assign "${taskTitle}".`);
      handleViewChange("list");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3.5 animate-in fade-in duration-300">
      <PageHeader
        title={
          viewMode === "list"
            ? "User Management & Task / Tag Assignment"
            : viewMode === "create_user"
              ? "Create Departmental User (Independent Profile)"
              : "Assign Field Task & Tag Quota (Tactical Allocation)"
        }
        description={
          viewMode === "list"
            ? "Manage departmental roles, register officers separately, and assign survey tasks with hardware tag quotas."
            : viewMode === "create_user"
              ? "Provision dedicated login credentials for forest officials and field personnel independently before task allocation."
              : "Select an active officer, define survey territory, and allocate specific hardware microchip tags for field scanning."
        }
        action={
          viewMode === "list" ? (
            <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto flex-wrap">
              <Button
                onClick={() => handleViewChange("create_user")}
                className="w-full sm:w-auto bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold tracking-wide shadow-md shadow-emerald-600/20 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] px-3.5 py-1.5 rounded-lg gap-1.5 text-xs border border-emerald-400/30 h-8.5"
              >
                <div className="h-5 w-5 rounded-md bg-white/20 flex items-center justify-center">
                  <UserPlus className="h-3 w-3 text-white" />
                </div>
                <span>Create User Separately</span>
              </Button>
              <Button
                onClick={() => handleViewChange("assign_task")}
                className="w-full sm:w-auto bg-gradient-to-r from-amber-500 via-orange-600 to-amber-700 hover:from-amber-600 hover:to-orange-700 text-white font-bold tracking-wide shadow-md shadow-amber-600/20 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] px-3.5 py-1.5 rounded-lg gap-1.5 text-xs border border-amber-400/30 h-8.5"
              >
                <div className="h-5 w-5 rounded-md bg-white/20 flex items-center justify-center">
                  <Tag className="h-3 w-3 text-white" />
                </div>
                <span> Assign Task & Tag Quota</span>
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              onClick={() => handleViewChange("list")}
              className="border-border/80 bg-card/80 hover:bg-emerald-500/10 hover:border-emerald-500/40 text-foreground font-semibold gap-1.5 px-3 py-1.5 rounded-lg shadow-2xs transition-all duration-200 text-xs h-8.5"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-emerald-600" />
              Back to UserLists
            </Button>
          )
        }
      />

      {viewMode === "list" && (
        <>
          {/* Premium KPI Telemetry Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
            <Card className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-background to-muted/20 border border-border/50 shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group backdrop-blur-xl">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-primary/10 blur-2xl group-hover:bg-primary/20 transition-all duration-500 group-hover:scale-150" />
              <CardContent className="p-5 flex items-center justify-between relative z-10">
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_8px_rgba(var(--primary),0.8)]" />
                    Directory Users
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold font-display tracking-tight text-foreground group-hover:text-primary transition-colors duration-300">{totalUsers}</span>
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 shadow-sm">
                      Active Portal
                    </span>
                  </div>
                </div>
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center text-primary shadow-inner group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500">
                  <Users className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-background to-muted/20 border border-border/50 shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group backdrop-blur-xl">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-emerald-500/10 blur-2xl group-hover:bg-emerald-500/20 transition-all duration-500 group-hover:scale-150" />
              <CardContent className="p-5 flex items-center justify-between relative z-10">
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                    Field Officers
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold font-display tracking-tight text-foreground group-hover:text-emerald-500 transition-colors duration-300">{activeOfficers}</span>
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 shadow-sm">
                      100% Ready
                    </span>
                  </div>
                </div>
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-inner group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500">
                  <UserCheck className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-background to-muted/20 border border-border/50 shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group backdrop-blur-xl">
              <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-amber-500/10 blur-2xl group-hover:bg-amber-500/20 transition-all duration-500 group-hover:scale-150" />
              <CardContent className="p-5 flex items-center justify-between relative z-10">
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
                    Assigned Tasks
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold font-display tracking-tight text-foreground group-hover:text-amber-500 transition-colors duration-300">{assignedTasksCount}</span>
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 shadow-sm">
                      In Progress
                    </span>
                  </div>
                </div>
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-500/5 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-inner group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-500">
                  <ClipboardList className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-background to-muted/20 border border-border/50 shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group backdrop-blur-xl">
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-indigo-500/10 blur-2xl group-hover:bg-indigo-500/20 transition-all duration-500 group-hover:scale-150" />
              <CardContent className="p-5 flex items-center justify-between relative z-10">
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
                    Allocated Tags
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold font-display tracking-tight text-foreground group-hover:text-indigo-500 transition-colors duration-300">{totalAllocatedTags}</span>
                    <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20 shadow-sm">
                      UHF / RFID
                    </span>
                  </div>
                </div>
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-indigo-500/20 to-indigo-500/5 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-inner group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500">
                  <Tag className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Search & Filters */}
          <div className="glass-card p-3 rounded-2xl shadow-lg border border-border/40 bg-gradient-to-r from-background/80 to-muted/30 backdrop-blur-xl mb-4">
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="relative w-full sm:w-96 group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Search className="h-4 w-4 text-muted-foreground group-focus-within:text-emerald-500 transition-colors" />
                </div>
                <Input
                  placeholder="Search name, phone, email, task, tag range..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-11 rounded-xl bg-background/60 border-border/50 focus-visible:ring-2 focus-visible:ring-emerald-500/40 text-sm font-medium shadow-inner transition-all hover:bg-background/80"
                />
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger className="w-full sm:w-56 h-11 rounded-xl bg-background/60 border-border/50 font-bold text-sm shadow-sm transition-all hover:bg-background/80">
                    <SelectValue placeholder="Filter by role" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-border/50 bg-card/95 backdrop-blur-xl text-sm shadow-2xl">
                    <SelectItem value="All" className="py-2.5">All Departmental Roles</SelectItem>
                    <SelectItem value="ADMIN" className="py-2.5 font-bold text-amber-600">Admin</SelectItem>
                    <SelectItem value="USER" className="py-2.5 font-bold text-emerald-600">Users</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Users Directory Table */}
          <Card className="glass-card shadow-md rounded-xl overflow-hidden border border-border/80">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-gradient-to-r from-muted/80 via-muted/50 to-transparent border-b border-border/70">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 pl-4 pr-3 whitespace-nowrap">Officer</TableHead>
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 px-3 whitespace-nowrap">Username / Contact</TableHead>
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 px-3 whitespace-nowrap">Role</TableHead>
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 px-3 whitespace-nowrap">Division</TableHead>
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 px-3 whitespace-nowrap">Assigned Task & Quota</TableHead>
                    <TableHead className="text-right font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 pl-3 pr-4 whitespace-nowrap">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border/40">
                  {filteredUsers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-16 text-muted-foreground font-medium">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <div className="h-12 w-12 rounded-2xl bg-muted/60 flex items-center justify-center text-muted-foreground/60">
                            <Users className="h-6 w-6" />
                          </div>
                          <p className="text-sm font-semibold">No departmental officers matched your query</p>
                          <p className="text-xs text-muted-foreground/80">Try adjusting your search keywords or role filter above.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedUsers.map((u) => (
                      <TableRow key={u.id} className="hover:bg-emerald-500/5 transition-colors group">
                        <TableCell className="pl-4 pr-3 py-3 align-middle whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="h-7 w-7 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-bold text-[10px] flex items-center justify-center shadow-2xs shrink-0">
                              {(u.name || "U")[0]?.toUpperCase()}
                            </div>
                            <span className="text-xs font-bold text-foreground group-hover:text-emerald-700 transition-colors truncate max-w-[130px]" title={u.name}>
                              {u.name}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-3 py-3 align-middle whitespace-nowrap">
                          <div className="text-xs font-semibold text-foreground font-mono flex items-center gap-1.5">
                            <Phone className="h-3 w-3 text-muted-foreground shrink-0" />
                            <span className="truncate max-w-[135px]" title={u.phone || ""}>{u.phone || "—"}</span>
                          </div>
                          {u.email && !u.email.endsWith("@evanya.gov.in") && (
                            <div className="text-[11px] text-muted-foreground truncate max-w-[155px] mt-0.5">{u.email}</div>
                          )}
                        </TableCell>
                        <TableCell className="px-3 py-3 align-middle whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold px-2 py-0.5 whitespace-nowrap ${String(u.role).toUpperCase() === "ADMIN"
                              ? "bg-amber-500/10 text-amber-700 border-amber-500/25"
                              : "bg-emerald-500/10 text-emerald-700 border-emerald-500/25"
                              }`}
                          >
                            {u.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-3 py-3 align-middle whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                            <MapPin className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                            <span className="truncate max-w-[140px]" title={u.region ?? "—"}>{u.region ?? "—"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="px-3 py-3 align-middle">
                          {u.assignedTask ? (
                            <div className="space-y-1 max-w-[230px]">
                              <div className="text-xs font-bold text-foreground truncate" title={u.assignedTask.title}>
                                {u.assignedTask.title}
                              </div>
                              <div className="flex items-center gap-1 flex-wrap">
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-semibold px-1.5 py-0 h-4.5 bg-emerald-500/10 text-emerald-700 border-emerald-500/25 whitespace-nowrap"
                                >
                                  {(u as any).assignedTasksCount > 1
                                    ? `${(u as any).assignedTasksCount} Missions`
                                    : "Active"}
                                </Badge>
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-semibold px-1.5 py-0 h-4.5 bg-teal-500/10 text-teal-700 border-teal-500/25 gap-1 whitespace-nowrap"
                                >
                                  <Trees className="h-2.5 w-2.5" />
                                  {u.assignedTask.numberOfTrees}
                                </Badge>
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-semibold px-1.5 py-0 h-4.5 bg-indigo-500/10 text-indigo-700 border-indigo-500/25 gap-1 whitespace-nowrap"
                                >
                                  <Tag className="h-2.5 w-2.5" />
                                  {u.assignedTask.numberOfTags ?? 0} {u.assignedTask.tagType ?? "UHF"}
                                </Badge>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-muted-foreground font-medium">Unassigned</span>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedUserId(u.id);
                                  handleViewChange("assign_task");
                                }}
                                className="h-6 px-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-500/10 rounded-md"
                              >
                                + Assign
                              </Button>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right pl-3 pr-4 py-3 align-middle whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              size="icon"
                              variant="outline"
                              title="Edit User"
                              onClick={() => {
                                setFullName(u.name);
                                setPhone(u.phone || "");
                                setUserRole(u.role);
                                setUserRegion(u.region || "");
                                setStateId((u as any).stateId || "");
                                setDistrictId((u as any).districtId || "");
                                setAssignmentAreaId((u as any).assignmentAreaId || "");
                                setAccountActive(u.active);
                                setPassword(""); // Empty for new password input
                                setSelectedUserId(u.id);
                                handleViewChange("create_user", true);
                              }}
                              className="h-7 w-7 rounded-lg bg-background border-border/70 text-muted-foreground hover:text-emerald-700 hover:bg-emerald-500/10 hover:border-emerald-500/30 shadow-2xs"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedUserId(u.id);
                                handleViewChange("assign_task");
                                toast.info(`Assigning task & tags specifically to ${u.name}`);
                              }}
                              className="h-7 px-2.5 rounded-lg text-[11px] font-semibold border-emerald-500/30 text-emerald-700 hover:bg-emerald-500/10 gap-1 shadow-2xs whitespace-nowrap"
                            >
                              <Tag className="h-3 w-3" />
                              Assign
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            {/* Pagination Controls */}
            {filteredUsers.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t border-border/50 bg-muted/20 gap-3">
                <div className="flex items-center gap-4">
                  <div className="text-sm text-muted-foreground font-semibold">
                    Showing <span className="text-foreground">{Math.min(filteredUsers.length, (currentPage - 1) * itemsPerPage + 1)}</span> to <span className="text-foreground">{Math.min(filteredUsers.length, currentPage * itemsPerPage)}</span> of <span className="text-foreground">{filteredUsers.length}</span> entries
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground font-semibold">Show</span>
                    <Select value={itemsPerPage.toString()} onValueChange={(v) => setItemsPerPage(Number(v))}>
                      <SelectTrigger className="h-8 text-sm w-[70px] rounded-lg border-border/50 bg-background/60 hover:bg-background/80 transition-colors shadow-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-lg shadow-xl border-border/50 bg-card/95 backdrop-blur-xl">
                        <SelectItem value="5">5</SelectItem>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="20">20</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-background/40 p-1 rounded-xl border border-border/40 shadow-sm">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="h-8 px-4 text-sm font-bold rounded-lg hover:bg-background hover:shadow-sm transition-all text-muted-foreground hover:text-foreground"
                  >
                    Previous
                  </Button>
                  <div className="text-sm font-extrabold px-3 py-1 bg-background rounded-lg shadow-sm border border-border/50 text-primary">
                    Page {currentPage} of {Math.max(1, totalPages)}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages || totalPages === 0}
                    className="h-8 px-4 text-sm font-bold rounded-lg hover:bg-background hover:shadow-sm transition-all text-muted-foreground hover:text-foreground"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </>
      )}

      {/* View Mode 1: Create / Edit Departmental User (Independent Profile) */}
      {viewMode === "create_user" && (
        <Card className="shadow-2xl overflow-hidden rounded-2xl w-full max-w-none border border-emerald-500/35 bg-gradient-to-b from-card/95 via-card/90 to-card/95 backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-300">
          <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 shadow-sm shadow-emerald-500/50" />
          <CardHeader className="p-5 sm:p-6 border-b border-border/70 bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent relative overflow-hidden">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
            <div className="flex items-center justify-between flex-wrap gap-3 relative z-10">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span>{selectedUserId ? "Modify Officer Profile" : "Departmental Official Enrollment"}</span>
                </div>
                <CardTitle className="text-xl sm:text-2xl font-display font-black text-foreground tracking-tight flex items-center gap-2.5">
                  <span>{selectedUserId ? "Edit Departmental Officer Credentials" : "Create Departmental User (Independent Profile)"}</span>
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm text-muted-foreground font-medium leading-relaxed max-w-3xl">
                  Provision dedicated login credentials for forest officials and field personnel independently before task allocation.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <form onSubmit={handleCreateUserSeparately} autoComplete="off">
            <CardContent className="p-5 sm:p-7 space-y-6">
              <div className="flex items-center justify-between border-b border-border/70 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-inner">
                    <UserCheck className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-sm sm:text-base text-foreground tracking-tight">
                      Officer Identity & Login Credentials
                    </h3>
                    <p className="text-xs text-muted-foreground font-medium">
                      Configure official access credentials and base division independently before task allocation
                    </p>
                  </div>
                </div>
              </div>

              {/* Clean, focused grid with only essential credentials */}
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {/* 1. Full Name */}
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1">
                    <span>Full Name</span>
                    <span className="text-emerald-600 font-extrabold">*</span>
                  </Label>
                  <Input
                    id="fullName"
                    name="officer-full-name"
                    autoComplete="off"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Vikram Singh Rawat"
                    required
                    className="h-10 rounded-xl bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/50 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40"
                  />
                </div>

                {/* 2. User Name */}
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1">
                    <span>User Name</span>
                    <span className="text-emerald-600 font-extrabold">*</span>
                  </Label>
                  <div className="relative group">
                    <UserCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
                    <Input
                      id="phone"
                      name="officer-username"
                      type="text"
                      autoComplete="off"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. vikram.rawat"
                      required
                      className="pl-9.5 h-10 rounded-xl bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/50 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40"
                    />
                  </div>
                </div>

                {/* 3. Password */}
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1">
                    <span>{selectedUserId ? "Change Password" : "Login Password"}</span>
                    {!selectedUserId && <span className="text-emerald-600 font-extrabold">*</span>}
                  </Label>
                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
                    <Input
                      id="password"
                      name="officer-login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={selectedUserId ? "Leave empty to keep current password" : "Enter initial password"}
                      required={!selectedUserId}
                      className="pl-9.5 pr-9.5 h-10 rounded-xl bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/50 font-mono font-bold text-xs shadow-inner transition-all hover:border-emerald-500/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* 4. Departmental Role (Searchable) */}
                <div className="space-y-2">
                  <Label htmlFor="userRole" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1">
                    <span>Departmental Role</span>
                    <span className="text-emerald-600 font-extrabold">*</span>
                  </Label>
                  <Popover open={openRoleCombo} onOpenChange={setOpenRoleCombo}>
                    <PopoverTrigger asChild>
                      <Button
                        id="userRole"
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={openRoleCombo}
                        className="w-full justify-between h-10 rounded-xl bg-background/90 border-border/80 font-bold text-xs shadow-inner transition-all hover:border-emerald-500/40 hover:bg-background"
                      >
                        <span className={userRole ? "text-foreground truncate" : "text-muted-foreground font-medium"}>
                          {DEPARTMENTAL_ROLES.find((r) => r.value === userRole)?.label || userRole || "Select Departmental Role"}
                        </span>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl shadow-xl" align="start">
                      <Command>
                        <CommandInput placeholder="Search departmental role..." className="h-9 text-xs" />
                        <CommandList>
                          <CommandEmpty className="py-4 text-center text-xs text-muted-foreground">No matching role found.</CommandEmpty>
                          <CommandGroup>
                            {DEPARTMENTAL_ROLES.map((r) => (
                              <CommandItem
                                key={r.value}
                                value={`${r.value} ${r.label}`}
                                onSelect={() => {
                                  setUserRole(r.value);
                                  setOpenRoleCombo(false);
                                }}
                                className={`text-xs font-bold py-2.5 cursor-pointer ${r.colorClass}`}
                              >
                                <Check className={`mr-2 h-3.5 w-3.5 ${userRole === r.value ? "opacity-100 text-emerald-600" : "opacity-0"}`} />
                                {r.label}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* 5. Assigned Forest Division / Base Headquarters (Searchable) */}
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="userRegion" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1">
                    <span>Assigned Forest Division / Base Headquarters</span>
                    <span className="text-emerald-600 font-extrabold">*</span>
                  </Label>
                  <Popover open={openDivisionCombo} onOpenChange={setOpenDivisionCombo}>
                    <PopoverTrigger asChild>
                      <Button
                        id="userRegion"
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={openDivisionCombo}
                        className="w-full justify-between h-10 rounded-xl bg-background/90 border-border/80 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40 hover:bg-background"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <MapPin className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span className={userRegion ? "text-foreground truncate" : "text-muted-foreground font-medium truncate"}>
                            {userRegion || "Select Forest Division"}
                          </span>
                        </div>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl shadow-xl" align="start">
                      <Command>
                        <CommandInput placeholder="Search forest division..." className="h-9 text-xs" />
                        <CommandList className="max-h-64">
                          <CommandEmpty className="py-4 text-center text-xs text-muted-foreground">No division found.</CommandEmpty>
                          <CommandGroup>
                            {allDivisions.map((div) => (
                              <CommandItem
                                key={div.id}
                                value={`${div.name} ${div.type || ""}`}
                                onSelect={() => {
                                  setUserRegion(div.name);
                                  setOpenDivisionCombo(false);
                                }}
                                className="text-xs font-medium py-2 cursor-pointer"
                              >
                                <Check className={`mr-2 h-3.5 w-3.5 shrink-0 ${userRegion === div.name ? "opacity-100 text-emerald-600" : "opacity-0"}`} />
                                <span className="truncate">{div.name}</span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* 6. Account Status Active Toggle */}
                <div className="sm:col-span-2 lg:col-span-3 pt-3 border-t border-border/60">
                  <div className="flex items-center justify-between p-4 rounded-xl bg-card/70 border border-border/80 shadow-2xs hover:border-emerald-500/40 transition-all">
                    <div className="space-y-1">
                      <div className="text-xs font-black text-foreground flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 rounded-full ${accountActive ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground"}`} />
                        <span>Account Access Status ({accountActive ? "Active" : "Inactive"})</span>
                      </div>
                      <p className="text-xs text-muted-foreground font-medium">
                        Enable or suspend credentials for timber traceability system login
                      </p>
                    </div>
                    <Switch
                      checked={accountActive}
                      onCheckedChange={setAccountActive}
                      className="data-[state=checked]:bg-emerald-600 scale-110"
                    />
                  </div>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-5 border-t border-border/70">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleViewChange("list")}
                  className="w-full sm:w-auto rounded-xl border-border/80 font-bold h-10 px-5 text-xs hover:bg-muted transition-all"
                >
                  Cancel & Return
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black tracking-wide shadow-lg shadow-emerald-600/25 rounded-xl h-10 px-7 text-xs transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving Officer Profile...
                    </>
                  ) : (
                    <>
                      <UserPlus className="mr-2 h-4 w-4" />
                      {selectedUserId ? "Update Officer Profile" : "Register Departmental User"}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* View Mode 2: Assign Task & Tag Quota (Tactical Allocation) */}
      {viewMode === "assign_task" && (
        <Card className="shadow-2xl overflow-hidden rounded-2xl w-full max-w-none border border-amber-500/35 bg-gradient-to-b from-card/95 via-card/90 to-card/95 backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-300">
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-600 shadow-sm shadow-amber-500/50" />
          <CardHeader className="p-5 sm:p-6 border-b border-border/70 bg-gradient-to-r from-amber-500/15 via-orange-500/5 to-transparent relative overflow-hidden">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
            <div className="flex items-center justify-between flex-wrap gap-3 relative z-10">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-mono font-bold text-amber-700 dark:text-amber-300 border border-amber-500/30 shadow-2xs">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500 shadow-xs shadow-amber-500/50" />
                  </span>
                  <span>TACTICAL DISPATCH MODULE // FIELD QUOTA</span>
                </div>
                <CardTitle className="text-xl sm:text-2xl font-display font-black text-foreground tracking-tight flex items-center gap-2.5">
                  <span>Assign Field Mission & Hardware Tags</span>
                  <Badge className="bg-gradient-to-r from-amber-600 to-orange-600 text-white text-[10px] px-2 py-0.5 font-mono font-bold shadow-xs">
                    REALTIME DISPATCH
                  </Badge>
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm text-muted-foreground font-medium leading-relaxed max-w-3xl">
                  Select an active field officer, configure operational parameters, and allocate precise TagAadhar microchip inventory slots for mobile scanning.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <form onSubmit={handleAssignTaskSeparately}>
            <CardContent className="p-5 sm:p-7 space-y-6">
              {/* Step 1: Target Officer Selection (assignedToId) */}
              <div className="space-y-4 rounded-2xl bg-card/70 p-5 border border-border/80 shadow-sm backdrop-blur-md relative overflow-hidden hover:border-amber-500/40 transition-all">
                <div className="flex items-center justify-between border-b border-border/70 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-inner shrink-0">
                      <UserCheck className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h3 className="font-display font-black text-sm sm:text-base text-foreground tracking-tight">
                        Target Officer Selection
                      </h3>
                      <p className="text-xs text-muted-foreground font-medium">Choose an active departmental officer ID to receive and execute this task</p>
                    </div>
                  </div>
                  <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg shadow-2xs">
                    STEP 01 // OFFICER
                  </Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 items-end">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="selectedUserId" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between min-h-[22px]">
                      <span>Assigned Officer ID</span>
                      <span className="text-amber-600 dark:text-amber-400 font-mono font-extrabold text-[10px] bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/25">REQUIRED</span>
                    </Label>
                    <Select
                      value={selectedUserId}
                      onValueChange={setSelectedUserId}
                    >
                      <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-bold text-xs shadow-inner transition-all hover:border-amber-500/40">
                        <SelectValue placeholder="Select an active departmental user ID..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-72 rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl shadow-2xl">
                        {list.filter((u) => u.role?.toUpperCase() !== "ADMIN").map((u) => (
                          <SelectItem key={u.id} value={u.id} className="py-2.5 rounded-lg cursor-pointer transition-colors">
                            <div className="flex items-center justify-between w-full pr-2 gap-3 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-foreground">{u.name}</span>
                                <span className="font-mono text-[10px] font-bold text-muted-foreground bg-muted/80 px-1.5 py-0.5 rounded border border-border/60">[{u.id}]</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Badge variant="outline" className="text-[9px] font-bold border-border/80 px-1.5 py-0">
                                  {u.role}
                                </Badge>
                                {u.assignedTask && (
                                  <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0 rounded border border-emerald-500/25 flex items-center gap-1">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Active Mission
                                  </span>
                                )}
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Step 2: Task Categorization & Scope */}
              <div className="space-y-4 rounded-2xl bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-indigo-500/10 p-5 border border-amber-500/35 shadow-sm relative overflow-hidden backdrop-blur-md">
                <div className="absolute top-0 right-0 -mt-10 -mr-10 h-32 w-32 rounded-full bg-amber-500/10 blur-2xl pointer-events-none" />
                <div className="flex items-center justify-between border-b border-amber-500/25 pb-3 relative z-10">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-700 dark:text-amber-300 shadow-inner shrink-0">
                      <ClipboardList className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h3 className="font-display font-black text-sm sm:text-base text-foreground tracking-tight">
                        Task Categorization & Scope
                      </h3>
                      <p className="text-xs text-muted-foreground font-medium">Define task title, operational protocol, and execution classification</p>
                    </div>
                  </div>
                  <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg shadow-2xs">
                    STEP 02 // IDENTITY
                  </Badge>
                </div>

                <div className="grid gap-4 sm:grid-cols-3 relative z-10 items-end">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="taskTitle" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between min-h-[22px]">
                      <span>Task Title</span>
                      <span className="text-amber-600 dark:text-amber-400 font-mono font-extrabold text-[10px] bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/25">REQUIRED</span>
                    </Label>
                    <Input
                      id="taskTitle"
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="e.g. Survey Dehradun Forest Division (North Sector)"
                      required
                      className="h-10 rounded-xl bg-background/90 border-amber-500/40 font-semibold text-xs shadow-inner transition-all focus-visible:ring-2 focus-visible:ring-amber-500 hover:border-amber-500/60"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="taskType" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between min-h-[22px]">
                      <span>Execution Type</span>
                    </Label>
                    <Select value={taskType} onValueChange={setTaskType}>
                      <SelectTrigger className="h-10 rounded-xl bg-background/90 border-amber-500/40 font-bold text-xs shadow-inner transition-all hover:border-amber-500/60">
                        <SelectValue placeholder="Select Execution Type" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl text-xs shadow-xl">
                        <SelectItem value="INSTALLATION" className="font-bold py-2.5">INSTALLATION (TagAadhar Slots)</SelectItem>
                        <SelectItem value="INSPECTION" className="font-bold py-2.5">INSPECTION (Field Verification)</SelectItem>
                        <SelectItem value="AUDIT" className="font-bold py-2.5">AUDIT (Regulatory Check)</SelectItem>
                        <SelectItem value="MAINTENANCE" className="font-bold py-2.5">MAINTENANCE (Transponder Repair)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2 sm:col-span-3">
                    <Label htmlFor="taskDescription" className="text-xs font-bold uppercase tracking-wider text-foreground min-h-[22px] flex items-center">
                      Task Description & Operational Protocol
                    </Label>
                    <Textarea
                      id="taskDescription"
                      value={taskDescription}
                      onChange={(e) => setTaskDescription(e.target.value)}
                      placeholder="e.g. Collect one complete tree record with high-resolution photos and GPS coordinates for timber traceability compliance."
                      rows={2}
                      className="rounded-xl bg-background/90 border-amber-500/40 font-medium text-xs leading-relaxed shadow-inner transition-all focus-visible:ring-2 focus-visible:ring-amber-500 hover:border-amber-500/60"
                    />
                  </div>
                </div>
              </div>

              {/* Step 3: Geographical Target & Quota */}
              <div className="space-y-4 rounded-2xl bg-card/70 p-5 border border-border/80 shadow-sm backdrop-blur-md relative overflow-hidden hover:border-indigo-500/40 transition-all">
                <div className="flex items-center justify-between border-b border-border/70 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-indigo-500/15 border border-indigo-500/35 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-inner shrink-0">
                      <Trees className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h3 className="font-display font-black text-sm sm:text-base text-foreground tracking-tight">
                        Geographical Target & Quota
                      </h3>
                      <p className="text-xs text-muted-foreground font-medium">Assign regional master division boundaries and allocate exact hardware tag count</p>
                    </div>
                  </div>
                  <Badge className="bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg shadow-2xs">
                    STEP 03 // TARGETS
                  </Badge>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-start">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="stateId" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between h-6">
                      <span className="truncate pr-1 flex items-center gap-1.5">
                        State ID
                        {loadingStates && <Loader2 className="h-3 w-3 animate-spin text-indigo-500 inline" />}
                      </span>
                    </Label>
                    {!manualLocationMode ? (
                      <Select
                        value={stateId}
                        onValueChange={(val) => {
                          setStateId(val);
                          setDistrictId("");
                          setAssignmentAreaId("");
                        }}
                      >
                        <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-mono text-xs font-bold shadow-inner transition-all hover:border-indigo-500/40 w-full">
                          <SelectValue placeholder={loadingStates ? "Fetching states..." : "Select Master State"} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl shadow-xl">
                          {statesList.length === 0 ? (
                            <SelectItem value="none" disabled className="text-xs">
                              {loadingStates ? "Loading states from API..." : "No states available"}
                            </SelectItem>
                          ) : (
                            statesList.map((st) => (
                              <SelectItem key={st.id} value={st.id} className="text-xs font-medium py-2.5">
                                <span className="font-mono font-bold mr-1.5 text-indigo-600 dark:text-indigo-400">[{st.code}]</span>
                                {st.name} <span className="text-[10px] text-muted-foreground ml-1 font-mono">({st.id.slice(0, 8)}...)</span>
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id="stateId"
                        value={stateId}
                        onChange={(e) => setStateId(e.target.value)}
                        placeholder="e.g. UK-01"
                        className="h-10 rounded-xl bg-background/90 border-border/80 font-mono text-xs font-bold shadow-inner transition-all hover:border-indigo-500/40 w-full"
                      />
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="districtId" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between h-6">
                      <span className="truncate pr-1 flex items-center gap-1.5">
                        District ID
                        {loadingDistricts && <Loader2 className="h-3 w-3 animate-spin text-indigo-500 inline" />}
                      </span>
                    </Label>
                    {!manualLocationMode ? (
                      <Select
                        value={districtId}
                        onValueChange={(val) => {
                          setDistrictId(val);
                          setAssignmentAreaId("");
                        }}
                        disabled={!stateId}
                      >
                        <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-mono text-xs font-bold shadow-inner transition-all hover:border-indigo-500/40 w-full">
                          <SelectValue placeholder={loadingDistricts ? "Fetching districts..." : stateId ? "Select District" : "Select State First"} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl shadow-xl">
                          {districtsList.length === 0 ? (
                            <SelectItem value="none" disabled className="text-xs">
                              {loadingDistricts ? "Loading districts from API..." : "No districts found for state"}
                            </SelectItem>
                          ) : (
                            districtsList.map((dt) => (
                              <SelectItem key={dt.id} value={dt.id} className="text-xs font-medium py-2.5">
                                <span className="font-mono font-bold mr-1.5 text-indigo-600 dark:text-indigo-400">[{dt.code}]</span>
                                {dt.name} <span className="text-[10px] text-muted-foreground ml-1 font-mono">({dt.id.slice(0, 8)}...)</span>
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id="districtId"
                        value={districtId}
                        onChange={(e) => setDistrictId(e.target.value)}
                        placeholder="e.g. DDN-EAST"
                        className="h-10 rounded-xl bg-background/90 border-border/80 font-mono text-xs font-bold shadow-inner transition-all hover:border-indigo-500/40 w-full"
                      />
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="assignmentAreaId" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between h-6">
                      <span className="truncate pr-1 flex items-center gap-1.5">
                        Area ID
                        {loadingAreas && <Loader2 className="h-3 w-3 animate-spin text-indigo-500 inline" />}
                      </span>
                    </Label>
                    {!manualLocationMode ? (
                      <Select
                        value={assignmentAreaId}
                        onValueChange={(val) => {
                          setAssignmentAreaId(val);
                          const area = assignmentAreasList.find((a) => a.id === val);
                          setAuthorityType(resolveAuthorityTypeForArea(area?.type));
                        }}
                        disabled={!districtId}
                      >
                        <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-mono text-xs font-bold shadow-inner transition-all hover:border-indigo-500/40 w-full">
                          <SelectValue placeholder={loadingAreas ? "Fetching areas..." : districtId ? "Select Assignment Area" : "Select District First"} />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl shadow-xl">
                          {assignmentAreasList.length === 0 ? (
                            <SelectItem value="none" disabled className="text-xs">
                              {loadingAreas ? "Loading areas from API..." : "No assignment areas found"}
                            </SelectItem>
                          ) : (
                            assignmentAreasList.map((ar) => (
                              <SelectItem key={ar.id} value={ar.id} className="text-xs font-medium py-2.5">
                                <span className="font-mono font-bold mr-1.5 text-indigo-600 dark:text-indigo-400">[{(ar.type || "AREA").split("_")[0]}]</span>
                                {ar.name} <span className="text-[10px] text-muted-foreground ml-1 font-mono">({ar.id.slice(0, 8)}...)</span>
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id="assignmentAreaId"
                        value={assignmentAreaId}
                        onChange={(e) => setAssignmentAreaId(e.target.value)}
                        placeholder="e.g. ZONE-A4"
                        className="h-10 rounded-xl bg-background/90 border-border/80 font-mono text-xs font-bold shadow-inner transition-all hover:border-indigo-500/40 w-full"
                      />
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="numberOfTrees" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between h-6">
                      <span className="truncate pr-1 flex items-center gap-1.5">Target Trees</span>
                    </Label>
                    <div className="relative group w-full">
                      <Trees className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600 transition-transform group-focus-within:scale-110" />
                      <Input
                        id="numberOfTrees"
                        type="number"
                        min={1}
                        value={numberOfTrees}
                        onChange={(e) => setNumberOfTrees(e.target.value === "" ? "" : Number(e.target.value))}
                        required
                        placeholder="e.g. 25"
                        className="pl-9.5 h-10 rounded-xl bg-background/90 border-border/80 font-mono font-bold text-xs shadow-inner transition-all hover:border-emerald-500/40 focus-visible:ring-2 focus-visible:ring-emerald-500/50 w-full"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5">
                <div>
                  <h3 className="text-sm font-bold">Survey location</h3>
                  <p className="text-xs text-muted-foreground">{getComputedLocation().locationLabel}</p>
                  <p className="mt-1 text-xs text-muted-foreground">SMS notifications are disabled for this release.</p>
                </div>
                <Button asChild variant="outline" className="gap-1.5">
                  <a href={getComputedLocation().mapsUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Preview Map
                  </a>
                </Button>
              </div> */}

              <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-5 border-t border-border/70">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleViewChange("list")}
                  className="w-full sm:w-auto rounded-xl border-border/80 font-bold h-10 px-5 text-xs hover:bg-muted transition-all"
                >
                  Cancel & Return
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto bg-gradient-to-r from-amber-600 via-orange-600 to-indigo-600 hover:from-amber-700 hover:to-orange-700 text-white font-black tracking-wide shadow-lg shadow-amber-600/25 rounded-xl h-10 px-7 text-xs transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Assigning Task...
                    </>
                  ) : (
                    <>
                      <ClipboardList className="mr-2 h-4 w-4" />
                      Assign Task
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

    </div>
  );
}
