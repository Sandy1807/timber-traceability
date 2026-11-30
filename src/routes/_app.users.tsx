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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { users, type Role, type User } from "@/lib/mock/data";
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
  Send,
  Loader2,
  CheckCircle2,
  Trees,
  MapPin,
  Phone,
  Lock,
  Building2,
  FileText,
  Sparkles,
  RefreshCw,
  Code2,
  Tag,
  Radio,
  Cpu,
  UserPlus,
  Award,
  Layers,
  Activity,
  FileJson,
  ChevronsUpDown,
  Check,
  KeyRound,
} from "lucide-react";

export const Route = createFileRoute("/_app/users")({
  head: () => ({ meta: [{ title: "User Management & Task Assignment — Timber Traceability" }] }),
  component: UsersPage,
});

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
  const [getApiData, setGetApiData] = useState<any>(null);
  const [fetchingGet, setFetchingGet] = useState(false);
  const [showGetPreview, setShowGetPreview] = useState(false);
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
      setStateId("");
      setDistrictId("");
      setAssignmentAreaId("");
      setAccountActive(true);
      setHardwarePermissions(true);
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
  const [hardwarePermissions, setHardwarePermissions] = useState(true);

  // Separate Task & Tag Quota assignment states
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskType, setTaskType] = useState("INSTALLATION");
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

  const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) || "https://hirectx.com/evanya-dev";

  const getAuthToken = () => {
    try {
      const sessionToken = JSON.parse(localStorage.getItem("tts.session") || "{}")?.token;
      if (sessionToken) return sessionToken;
    } catch { }
    return (
      localStorage.getItem("adminToken") ||
      localStorage.getItem("token") ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI3ZDI2ZTc2OS05YzNmLTQwMmYtYWE1Yy1jNWZkYTk4MzQ5NDkiLCJyb2xlIjoiQURNSU4iLCJpYXQiOjE3ODM1ODkyMTksImV4cCI6MTc4NDE5NDAxOX0.W3Avbz1WnoQ_8UPI2OnwnXLJ5Fn8q1RFiXQ4NhupEkw"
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
          if (data.data.length > 0 && !stateId) {
            setStateId(data.data[0].id);
          }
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
          if (data.data.length > 0) {
            if (!districtId || !data.data.some((d: any) => d.id === districtId)) {
              setDistrictId(data.data[0].id);
            }
          } else {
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
      const extRes = await fetch(`${API_BASE_URL}/api/locations/assignment-areas?stateId=${sId}&districtId=${dId}&authorityType=${authorityType}`, {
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
          if (data.data.length > 0) {
            if (!assignmentAreaId || !data.data.some((a: any) => a.id === assignmentAreaId)) {
              setAssignmentAreaId(data.data[0].id);
            }
          } else {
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
    }
  }, [stateId]);

  useEffect(() => {
    if (stateId && districtId) {
      fetchAssignmentAreasFromApi(stateId, districtId);
    }
  }, [stateId, districtId, authorityType]);

  const fetchUsersWithTaskFromApi = async () => {
    setFetchingGet(true);
    try {
      let data: any = null;
      let resOk = false;
      let status = 0;

      // 1. Try querying external central baseurl directly (${API_BASE_URL}/api/admin/users)
      try {
        const extRes = await fetch(`${API_BASE_URL}/api/admin/users`, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${getAuthToken()}`,
            "Content-Type": "application/json",
          },
        });
        status = extRes.status;
        if (extRes.ok) {
          data = await extRes.json();
          resOk = true;
        } else {
          try {
            data = await extRes.json();
          } catch { }
        }
      } catch (extErr) { }

      setGetApiData(data || {
        apiEndpoint: `${API_BASE_URL}/api/admin/users`,
        success: false,
        status: status || 500,
        message: `HTTP ${status || 500} error when accessing ${API_BASE_URL}/api/admin/users`,
      });

      const rawList = data?.users || data?.data || (Array.isArray(data) ? data : null);
      if (resOk && (data?.success || rawList) && Array.isArray(rawList)) {
        toast.success(`Extracted ${data?.count ?? rawList.length} real users from ${API_BASE_URL}/api/admin/users`);
        const mapped: User[] = rawList.map((u: any) => ({
          id: u.id || `U-${Math.floor(100 + Math.random() * 899)}`,
          name: u.fullName || u.name || "Unknown User",
          email: u.email || `${(u.phone || "user").replace(/[^0-9a-z]/gi, "")}@evanya.gov.in`,
          phone: u.phone || "N/A",
          role: u.role || "USER",
          active: u.active ?? true,
          region: u.region || "Dehradun Forest Division",
          assignedTask: u.assignedTask || u.task,
        }));
        setList(mapped);
      } else {
        toast.warning(data?.message || data?.error || `Could not fetch real users from ${API_BASE_URL}/api/admin/users (Status: ${status || "Network Error"})`);
      }
    } catch (err: any) {
      console.error("GET API error:", err);
      setGetApiData({
        apiEndpoint: `${API_BASE_URL}/api/admin/users`,
        success: false,
        error: err?.message || "Failed to extract data from API endpoint.",
      });
      toast.error(`API Extraction Error: ${err?.message || "Failed to reach server"}`);
    } finally {
      setFetchingGet(false);
    }
  };

  useEffect(() => {
    fetchUsersWithTaskFromApi();
  }, []);

  // Handler 1: Separate User Creation (user ko alag create karo)
  const handleCreateUserSeparately = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) {
      return toast.error("Please fill in full name and phone number.");
    }

    setLoading(true);
    const payload: any = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      role: userRole,
      region: userRegion,
      stateId,
      districtId,
      assignmentAreaId,
      active: accountActive,
      hardwarePermissions,
    };
    if (password) payload.password = password;
    if (selectedUserId) payload.id = selectedUserId;

    try {
      let data: any = null;
      let resOk = false;

      // 1. Try primary external baseurl endpoint first
      try {
        const extRes = await fetch(selectedUserId ? `${API_BASE_URL}/api/admin/users/${selectedUserId}` : `${API_BASE_URL}/api/admin/users`, {
          method: selectedUserId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${getAuthToken()}`,
          },
          body: JSON.stringify(payload),
        });
        if (extRes.ok || extRes.status === 201) {
          data = await extRes.json();
          resOk = true;
        }
      } catch (extErr) { }

      if (resOk) {
        toast.success(data.message || `Departmental User "${fullName}" created successfully via ${API_BASE_URL}/api/admin/users!`);
        if (data.user?.id) {
          setSelectedUserId(data.user.id);
        }
      } else {
        toast.warning(data?.message || data?.error || "Could not create user on enterprise gateway.");
      }

      await fetchUsersWithTaskFromApi();

      toast.info(`Attempted creation of ${fullName}.`);
      handleViewChange("list");
    } catch (err) {
      console.error("API error:", err);
      await fetchUsersWithTaskFromApi();
      toast.error(`Error creating user "${fullName}".`);
      handleViewChange("list");
    } finally {
      setLoading(false);
    }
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

    setLoading(true);
    try {
      const payload = {
        userId: selectedUserId,
        assignedToId: selectedUserId,
        title: taskTitle,
        description: taskDescription || "No description provided",
        type: taskType,
        authorityType,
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

      if (resOk || data?.success) {
        setList((prev) =>
          prev.map((u) => {
            if (u.id === selectedUserId) {
              return {
                ...u,
                assignedTask: {
                  id: data.data?.task?.id || `task-${Date.now()}`,
                  title: payload.title,
                  description: payload.description,
                  status: "PENDING",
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
                },
              };
            }
            return u;
          })
        );
        toast.success(
          data?.message || `Assigned task "${taskTitle}" (${payload.type}) to selected officer via ${API_BASE_URL}/api/admin/tasks!`
        );
      } else {
        toast.warning(data?.message || data?.error || "Task creation failed on server.");
      }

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
                <span>+ Create User Separately</span>
              </Button>
              <Button
                onClick={() => handleViewChange("assign_task")}
                className="w-full sm:w-auto bg-gradient-to-r from-amber-500 via-orange-600 to-amber-700 hover:from-amber-600 hover:to-orange-700 text-white font-bold tracking-wide shadow-md shadow-amber-600/20 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] px-3.5 py-1.5 rounded-lg gap-1.5 text-xs border border-amber-400/30 h-8.5"
              >
                <div className="h-5 w-5 rounded-md bg-white/20 flex items-center justify-center">
                  <Tag className="h-3 w-3 text-white" />
                </div>
                <span>+ Assign Task & Tag Quota</span>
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
          {/* Pro-Level KPI Telemetry Cards */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="glass-card relative overflow-hidden rounded-xl border-l-3 border-l-primary shadow-xs hover:shadow-md transition-all duration-300 group">
              <div className="absolute top-0 right-0 -mt-4 -mr-4 h-20 w-20 rounded-full bg-primary/5 blur-2xl group-hover:bg-primary/10 transition-colors" />
              <CardContent className="p-3 flex items-center justify-between relative z-10">
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                    <span className="h-1 w-1 rounded-full bg-primary" />
                    Directory Users
                  </p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-extrabold font-display tracking-tight text-foreground">{totalUsers}</span>
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                      Active Portal
                    </span>
                  </div>
                </div>
                <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/30 flex items-center justify-center text-primary shadow-inner group-hover:scale-110 transition-transform duration-300">
                  <Users className="h-4.5 w-4.5" />
                </div>
              </CardContent>
            </Card>

            <Card className="glass-card relative overflow-hidden rounded-xl border-l-3 border-l-emerald-500 shadow-xs hover:shadow-md transition-all duration-300 group">
              <div className="absolute top-0 right-0 -mt-4 -mr-4 h-20 w-20 rounded-full bg-emerald-500/5 blur-2xl group-hover:bg-emerald-500/10 transition-colors" />
              <CardContent className="p-3 flex items-center justify-between relative z-10">
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                    <span className="h-1 w-1 rounded-full bg-emerald-500 animate-pulse" />
                    Field Officers
                  </p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-extrabold font-display tracking-tight text-foreground">{activeOfficers}</span>
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                      100% Ready
                    </span>
                  </div>
                </div>
                <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-inner group-hover:scale-110 transition-transform duration-300">
                  <UserCheck className="h-4.5 w-4.5" />
                </div>
              </CardContent>
            </Card>

            <Card className="glass-card relative overflow-hidden rounded-xl border-l-3 border-l-amber-500 shadow-xs hover:shadow-md transition-all duration-300 group">
              <div className="absolute top-0 right-0 -mt-4 -mr-4 h-20 w-20 rounded-full bg-amber-500/5 blur-2xl group-hover:bg-amber-500/10 transition-colors" />
              <CardContent className="p-3 flex items-center justify-between relative z-10">
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                    <span className="h-1 w-1 rounded-full bg-amber-500" />
                    Assigned Tasks
                  </p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-extrabold font-display tracking-tight text-foreground">{assignedTasksCount}</span>
                    <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                      In Progress
                    </span>
                  </div>
                </div>
                <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-amber-500/20 to-amber-500/5 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-inner group-hover:scale-110 transition-transform duration-300">
                  <ClipboardList className="h-4.5 w-4.5" />
                </div>
              </CardContent>
            </Card>

            <Card className="glass-card relative overflow-hidden rounded-xl border-l-3 border-l-indigo-500 shadow-xs hover:shadow-md transition-all duration-300 group">
              <div className="absolute top-0 right-0 -mt-4 -mr-4 h-20 w-20 rounded-full bg-indigo-500/5 blur-2xl group-hover:bg-indigo-500/10 transition-colors" />
              <CardContent className="p-3 flex items-center justify-between relative z-10">
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                    <span className="h-1 w-1 rounded-full bg-indigo-500" />
                    Allocated Tags
                  </p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-extrabold font-display tracking-tight text-foreground">{totalAllocatedTags}</span>
                    <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/20">
                      UHF / RFID
                    </span>
                  </div>
                </div>
                <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-indigo-500/20 to-indigo-500/5 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-inner group-hover:scale-110 transition-transform duration-300">
                  <Tag className="h-4.5 w-4.5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Search & Filters */}
          <Card className="glass-card p-2 rounded-xl shadow-2xs">
            <div className="flex flex-col sm:flex-row gap-2.5 items-center justify-between">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search name, phone, email, task, tag range..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8.5 h-8.5 rounded-lg bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 text-xs font-medium shadow-inner"
                />
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger className="w-full sm:w-48 h-8.5 rounded-lg bg-background/90 border-border/80 font-semibold text-xs">
                    <SelectValue placeholder="Filter by role" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-xl text-xs">
                    <SelectItem value="All">All Departmental Roles</SelectItem>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                    <SelectItem value="USER">Users</SelectItem>
                    {/* <SelectItem value="Forest Administrator">Forest Administrator</SelectItem>
                    <SelectItem value="Forest Officer">Forest Officer</SelectItem>
                    <SelectItem value="Inspector">Inspector</SelectItem>
                    <SelectItem value="Viewer">Viewer</SelectItem> */}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </Card>

          {/* Pro-Level Users Directory Table */}
          <Card className="glass-card shadow-md rounded-xl overflow-hidden border border-border/80">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-gradient-to-r from-muted/80 via-muted/50 to-transparent border-b border-border/70">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2 pl-4">Name / Credentials</TableHead>
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2">Contact & Email</TableHead>
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2">Role</TableHead>
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2">Division / Base</TableHead>
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2">Active Task & Hardware Quota</TableHead>
                    <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2">System Access</TableHead>
                    <TableHead className="text-right font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2 pr-4">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border/40">
                  {filteredUsers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-16 text-muted-foreground font-medium">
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
                      <TableRow key={u.id} className="hover:bg-emerald-500/5 transition-all duration-200 group">
                        <TableCell className="pl-4 py-2">
                          <div className="flex items-center gap-2.5">
                            <div>
                              <div className="text-xs font-bold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                {u.name}
                              </div>
                              {/* <div className="text-[10px] text-muted-foreground font-mono bg-muted/60 px-1.5 py-0 rounded border border-border/40 mt-0.5 inline-block">
                                {u.id}
                              </div> */}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-2">
                          <div className="text-xs font-bold text-foreground font-mono">{u.phone || "+91 98765 43210"}</div>
                          <div className="text-[10px] text-muted-foreground truncate max-w-[180px] mt-0.5">{u.email}</div>
                        </TableCell>
                        <TableCell className="py-2">
                          <Badge
                            variant={u.role === "Admin" ? "default" : "outline"}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${u.role === "Admin"
                              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 shadow-2xs"
                              : u.role === "Forest Officer"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 shadow-2xs"
                                : "bg-muted/80 text-foreground border-border/80"
                              }`}
                          >
                            {u.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground font-semibold py-2">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="h-3 w-3 text-emerald-500 shrink-0" />
                            <span>{u.region ?? "Dehradun Forest Division"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="py-2">
                          {u.assignedTask ? (
                            <div className="p-2 rounded-lg bg-card/90 border border-emerald-500/30 shadow-2xs max-w-sm space-y-1 group-hover:border-emerald-500/50 transition-colors">
                              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  Active Mission
                                </span>
                                <div className="flex items-center gap-1">
                                  <Badge className="bg-emerald-600/90 hover:bg-emerald-600 text-[9px] h-4 px-1.5 text-white font-bold flex items-center gap-1 shadow-2xs">
                                    <Trees className="h-2.5 w-2.5" />
                                    {u.assignedTask.numberOfTrees} {u.assignedTask.numberOfTrees === 1 ? "Tree" : "Trees"}
                                  </Badge>
                                  <Badge className="bg-gradient-to-r from-amber-600 to-orange-600 text-[9px] h-4 px-1.5 text-white font-bold flex items-center gap-1 shadow-2xs">
                                    <Tag className="h-2.5 w-2.5" />
                                    {u.assignedTask.numberOfTags ?? 50} {u.assignedTask.tagType ?? "UHF"} Tags
                                  </Badge>
                                </div>
                              </div>
                              <div className="text-[11px] font-bold text-foreground truncate" title={u.assignedTask.title}>
                                {u.assignedTask.title}
                              </div>
                              <div className="text-[10px] text-muted-foreground line-clamp-1 leading-normal font-medium" title={u.assignedTask.description}>
                                {u.assignedTask.description}
                              </div>
                              <div className="flex items-center justify-between text-[9px] font-mono bg-muted/60 px-1.5 py-0.5 rounded border border-border/50 text-muted-foreground">
                                <span className="truncate">Range: {u.assignedTask.tagBatchRange || "TAG-2026-80001 to 80050"}</span>
                                <span className="text-emerald-600 dark:text-emerald-400 font-extrabold uppercase shrink-0 ml-1.5">{u.assignedTask.tagType || "UHF"}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="p-2 rounded-lg bg-muted/40 border border-dashed border-border/80 max-w-sm flex items-center justify-between">
                              <span className="text-[11px] text-muted-foreground italic flex items-center gap-1 font-medium">
                                <Layers className="h-3 w-3 text-muted-foreground/60" /> Unassigned Officer
                              </span>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedUserId(u.id);
                                  handleViewChange("assign_task");
                                }}
                                className="h-5.5 px-2 text-[9px] font-bold text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/10"
                              >
                                + Assign Quota
                              </Button>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="py-2">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={u.active}
                              onCheckedChange={(v) => {
                                setList((xs) =>
                                  xs.map((x) => (x.id === u.id ? { ...x, active: v } : x))
                                );
                                toast.message(`${u.name} ${v ? "activated" : "deactivated"}`);
                              }}
                            />
                            <span className={`text-xs font-medium ${u.active ? "text-emerald-600" : "text-muted-foreground"}`}>
                              {u.active ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right py-2 pr-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              title="Edit User / Change Password"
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
                              className="h-7.5 w-7.5 p-0 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-500/10 border-border/80 shadow-2xs transition-colors"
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
                              className="text-[11px] h-6.5 px-2 border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 gap-1"
                            >
                              <Tag className="h-2.5 w-2.5" />
                              Assign Quota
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
                <div className="flex items-center gap-3">
                  <div className="text-xs text-muted-foreground font-medium">
                    Showing {Math.min(filteredUsers.length, (currentPage - 1) * itemsPerPage + 1)} to {Math.min(filteredUsers.length, currentPage * itemsPerPage)} of {filteredUsers.length} entries
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">Show</span>
                    <Select value={itemsPerPage.toString()} onValueChange={(v) => setItemsPerPage(Number(v))}>
                      <SelectTrigger className="h-7 text-xs w-[60px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5</SelectItem>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="20">20</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="h-8 px-3 text-xs"
                  >
                    Previous
                  </Button>
                  <div className="text-xs font-semibold px-2">
                    Page {currentPage} of {Math.max(1, totalPages)}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages || totalPages === 0}
                    className="h-8 px-3 text-xs"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Separate View Mode 1: Create Departmental User (Independent Profile) */}
      {/* Separate View Mode 1: Create Departmental User (Independent Profile) */}
      {viewMode === "create_user" && (
        <Card className="shadow-2xl overflow-hidden rounded-2xl w-full max-w-none border border-emerald-500/35 bg-gradient-to-b from-card/95 via-card/90 to-card/95 backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-300">
          <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 shadow-sm shadow-emerald-500/50" />
          <CardHeader className="p-5 sm:p-6 border-b border-border/70 bg-gradient-to-r from-emerald-500/15 via-teal-500/5 to-transparent relative overflow-hidden">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
            <div className="flex items-center justify-between flex-wrap gap-3 relative z-10">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shadow-2xs">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 shadow-xs shadow-emerald-500/50" />
                  </span>
                  <span>SECURE ENROLLMENT TERMINAL // NEW OFFICER</span>
                </div>
                <CardTitle className="text-xl sm:text-2xl font-display font-black text-foreground tracking-tight flex items-center gap-2.5">
                  <span>Register Departmental Officer Profile</span>
                  <Badge className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[10px] px-2 py-0.5 font-mono font-bold shadow-xs">
                    IDP-LINKED
                  </Badge>
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm text-muted-foreground font-medium leading-relaxed max-w-3xl">
                  Provision dedicated login credentials, assign territorial headquarters, and configure hardware scanning privileges for forest personnel.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <form onSubmit={handleCreateUserSeparately}>
            <CardContent className="p-5 sm:p-7 space-y-6">
              <div className="flex items-center justify-between border-b border-border/70 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-inner">
                    <UserCheck className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-sm sm:text-base text-foreground tracking-tight">
                      Officer Credential Information
                    </h3>
                  </div>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                    <span>Full Name</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono font-extrabold text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/25">REQUIRED</span>
                  </Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter full name"
                    required
                    className="h-10 rounded-xl bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/50 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40 placeholder:font-medium placeholder:text-muted-foreground/50"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                    <span>Phone Number</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono font-extrabold text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/25">REQUIRED</span>
                  </Label>
                  <div className="relative group">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Enter phone number"
                      required
                      className="pl-9.5 h-10 rounded-xl bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/50 font-mono font-bold text-xs shadow-inner transition-all hover:border-emerald-500/40 placeholder:font-medium placeholder:text-muted-foreground/50"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                    <span>Initial Password</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono font-extrabold text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/25">REQUIRED</span>
                  </Label>
                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
                    <Input
                      id="password"
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter initial password"
                      required
                      className="pl-9.5 h-10 rounded-xl bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/50 font-mono font-bold text-xs shadow-inner transition-all hover:border-emerald-500/40 placeholder:font-medium placeholder:text-muted-foreground/50"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="userRole" className="text-xs font-bold uppercase tracking-wider text-foreground min-h-[22px] flex items-center">
                    Departmental Roles
                  </Label>
                  <Select value={userRole} onValueChange={(v) => setUserRole(v as Role)}>
                    <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-bold text-xs shadow-inner transition-all hover:border-emerald-500/40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl text-xs shadow-xl">
                      <SelectItem value="USER" className="font-bold text-emerald-600 dark:text-emerald-400 py-2.5">USER (Standard Profile)</SelectItem>
                      <SelectItem value="ADMIN" className="font-bold text-amber-600 dark:text-amber-400 py-2.5">ADMIN (System Administrator)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5 space-y-2">
                  <Label htmlFor="stateId" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between h-6">
                    <span className="truncate pr-1 flex items-center gap-1.5">
                      State
                      {loadingStates && <Loader2 className="h-3 w-3 animate-spin text-emerald-500 inline" />}
                    </span>
                  </Label>
                  <Select value={stateId} onValueChange={(val) => setStateId(val)}>
                    <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40 w-full focus-visible:ring-2 focus-visible:ring-emerald-500/50">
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
                            <span className="font-mono font-bold mr-1.5 text-emerald-600 dark:text-emerald-400">[{st.code}]</span>
                            {st.name} <span className="text-[10px] text-muted-foreground ml-1 font-mono">({st.id.slice(0, 8)}...)</span>
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5 space-y-2">
                  <Label htmlFor="districtId" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between h-6">
                    <span className="truncate pr-1 flex items-center gap-1.5">
                      District (City)
                      {loadingDistricts && <Loader2 className="h-3 w-3 animate-spin text-emerald-500 inline" />}
                    </span>
                  </Label>
                  <Select value={districtId} onValueChange={(val) => setDistrictId(val)} disabled={!stateId && statesList.length > 0}>
                    <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40 w-full focus-visible:ring-2 focus-visible:ring-emerald-500/50">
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
                            <span className="font-mono font-bold mr-1.5 text-emerald-600 dark:text-emerald-400">[{dt.code}]</span>
                            {dt.name} <span className="text-[10px] text-muted-foreground ml-1 font-mono">({dt.id.slice(0, 8)}...)</span>
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5 space-y-2">
                  <Label htmlFor="assignmentAreaId" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between h-6">
                    <span className="truncate pr-1 flex items-center gap-1.5">
                      Area (Panchayat)
                      {loadingAreas && <Loader2 className="h-3 w-3 animate-spin text-emerald-500 inline" />}
                    </span>
                  </Label>
                  <Select value={assignmentAreaId} onValueChange={(val) => setAssignmentAreaId(val)} disabled={!districtId && districtsList.length > 0}>
                    <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40 w-full focus-visible:ring-2 focus-visible:ring-emerald-500/50">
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
                            <span className="font-mono font-bold mr-1.5 text-emerald-600 dark:text-emerald-400">[{ar.type.split("_")[0]}]</span>
                            {ar.name} <span className="text-[10px] text-muted-foreground ml-1 font-mono">({ar.id.slice(0, 8)}...)</span>
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 sm:col-span-2 xl:col-span-4">
                  <Label htmlFor="userRegion" className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Assigned Forest Division / Base Headquarters
                  </Label>
                  <div className="relative group">
                    <Popover open={openDivisionCombo} onOpenChange={setOpenDivisionCombo}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={openDivisionCombo}
                          className="w-full justify-between pl-9.5 h-10 rounded-xl bg-background/90 border-border/80 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40"
                        >
                          <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
                          {userRegion ? userRegion : "Select or search division..."}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent side="bottom" align="start" sideOffset={4} avoidCollisions={false} collisionPadding={20} className="w-[var(--radix-popover-trigger-width)] p-0 rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl shadow-xl z-[100]">
                        <Command>
                          <CommandInput placeholder="Search division..." />
                          <CommandList style={{ maxHeight: "min(300px, calc(var(--radix-popover-content-available-height) - 50px))" }} className="overflow-y-auto custom-scrollbar">
                            <CommandEmpty>No division found.</CommandEmpty>
                            <CommandGroup>
                              {allDivisions.map((div) => (
                                <CommandItem
                                  key={div.id}
                                  value={div.name}
                                  onSelect={(currentValue) => {
                                    setUserRegion(currentValue === userRegion ? "" : currentValue);
                                    setOpenDivisionCombo(false);
                                  }}
                                  className="font-medium text-xs py-2"
                                >
                                  <Check
                                    className={`mr-2 h-4 w-4 ${userRegion === div.name ? "opacity-100 text-emerald-600" : "opacity-0"
                                      }`}
                                  />
                                  {div.name}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                <div className="sm:col-span-2 xl:col-span-4 grid gap-4 sm:grid-cols-2 pt-3 border-t border-border/60">
                  <div className="flex items-center justify-between p-4 rounded-xl bg-card/70 border border-border/80 shadow-2xs hover:border-emerald-500/40 transition-all">
                    <div className="space-y-1">
                      <div className="text-xs font-black text-foreground flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse shadow-xs shadow-emerald-500/50" />
                        <span>Account Status Active</span>
                      </div>
                      <p className="text-xs text-muted-foreground font-medium">Provision login credentials and enable immediate field terminal access</p>
                    </div>
                    <Switch checked={accountActive} onCheckedChange={setAccountActive} className="data-[state=checked]:bg-emerald-600 scale-110" />
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-xl bg-card/70 border border-border/80 shadow-2xs hover:border-emerald-500/40 transition-all">
                    <div className="space-y-1">
                      <div className="text-xs font-black text-foreground flex items-center gap-2">
                        <Radio className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>UHF/RFID Scanner Permissions</span>
                      </div>
                      <p className="text-xs text-muted-foreground font-medium">Grant device hardware capabilities on Chainway C72 mobile interface</p>
                    </div>
                    <Switch checked={hardwarePermissions} onCheckedChange={setHardwarePermissions} className="data-[state=checked]:bg-emerald-600 scale-110" />
                  </div>
                </div>
              </div>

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
                      Creating Officer Profile...
                    </>
                  ) : (
                    <>
                      <UserPlus className="mr-2 h-4 w-4" />
                      Register Departmental User
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* Separate View Mode 2: Assign Task & Tag Quota (Independent Allocation) */}
      {/* Separate View Mode 2: Assign Task & Tag Quota (Independent Allocation) */}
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
                    <Select value={selectedUserId} onValueChange={setSelectedUserId}>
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
                        <SelectValue />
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
                      <Select value={stateId} onValueChange={(val) => setStateId(val)}>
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
                      <Select value={districtId} onValueChange={(val) => setDistrictId(val)} disabled={!stateId && statesList.length > 0}>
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
                      <Select value={assignmentAreaId} onValueChange={(val) => setAssignmentAreaId(val)} disabled={!districtId && districtsList.length > 0}>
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
                                <span className="font-mono font-bold mr-1.5 text-indigo-600 dark:text-indigo-400">[{ar.type.split("_")[0]}]</span>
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
                      Creating & Assigning Task...
                    </>
                  ) : (
                    <>
                      <ClipboardList className="mr-2 h-4 w-4" />
                      Assign Task ({numberOfTrees ? `${numberOfTrees} Target Trees` : "New Mission"})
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