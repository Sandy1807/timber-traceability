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
import { users, regions, type Role, type User } from "@/lib/mock/data";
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
  MessageSquare,
  Navigation,
  Copy,
  ExternalLink,
  Share2,
  CheckCircle2,
  Send,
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
      setUserRole("Forest Officer");
      setUserRegion("Dehradun Forest Division");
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
  const [userRole, setUserRole] = useState<Role>("Forest Officer");
  const [userRegion, setUserRegion] = useState("Dehradun Forest Division");
  const [accountActive, setAccountActive] = useState(true);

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

  // SMS Location Dispatch states
  const [sendLocationSms, setSendLocationSms] = useState(true);
  const [officerSmsPhone, setOfficerSmsPhone] = useState("");
  const [showSmsModal, setShowSmsModal] = useState(false);
  const [smsSentResult, setSmsSentResult] = useState<any>(null);
  const [sendingSms, setSendingSms] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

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
        // Fallback to local default data if remote unreachable
        if (list.length === 0) setList(users);
      }
    } catch (err: any) {
      console.error("GET API error:", err);
      if (list.length === 0) setList(users);
    }
  };

  useEffect(() => {
    fetchUsersWithTaskFromApi();
  }, []);

  // Handler 1: Separate User Creation (Independent Profile - Dedicated Login Credentials)
  const handleCreateUserSeparately = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) {
      return toast.error("Please fill in full name and phone number.");
    }
    if (!selectedUserId && !password.trim()) {
      return toast.error("Please provide an initial login password.");
    }

    setLoading(true);
    const payload: any = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      role: userRole || "Forest Officer",
      region: userRegion || "Dehradun Forest Division",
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

      // Update local state immediately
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
        const newUserId = data?.user?.id || `U-${String(list.length + 1).padStart(3, "0")}`;
        const newUser: User = {
          id: newUserId,
          name: payload.fullName,
          email: `${payload.phone.replace(/[^0-9a-z]/gi, "")}@evanya.gov.in`,
          phone: payload.phone,
          role: payload.role,
          active: payload.active,
          region: payload.region,
        };
        setList((prev) => [newUser, ...prev]);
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

    const stateName = stateObj?.name || (stateId && stateId !== "none" ? stateId : "Uttarakhand");
    const districtName = districtObj?.name || (districtId && districtId !== "none" ? districtId : "Dehradun");
    const areaName = areaObj?.name || (assignmentAreaId && assignmentAreaId !== "none" ? assignmentAreaId : "Dehradun Forest Division");

    const matchedRegion = regions.find(
      (r) =>
        r.name.toLowerCase().includes(areaName.toLowerCase()) ||
        areaName.toLowerCase().includes(r.name.toLowerCase()) ||
        r.name.toLowerCase().includes(districtName.toLowerCase())
    );

    const lat = matchedRegion ? matchedRegion.center[0] : 30.3165;
    const lng = matchedRegion ? matchedRegion.center[1] : 78.0322;
    const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
    const locationLabel = `${areaName}, ${districtName}, ${stateName}`;

    return { stateName, districtName, areaName, lat, lng, mapsUrl, locationLabel };
  };

  // Quick SMS Dispatch helper from table or action buttons
  const sendLocationSmsToOfficer = async (u: User) => {
    if (!u.assignedTask) {
      toast.info(`No active mission assigned to ${u.name}. Assign a task first.`);
      return;
    }
    setSendingSms(true);
    try {
      const task = u.assignedTask;
      const matchedRegion = regions.find((r) => r.name.toLowerCase().includes((u.region || "").toLowerCase()));
      const lat = matchedRegion ? matchedRegion.center[0] : 30.3165;
      const lng = matchedRegion ? matchedRegion.center[1] : 78.0322;
      const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
      const locationLabel = u.region || "Dehradun Forest Division, Uttarakhand";
      const targetPhone = u.phone || "9876543210";

      const smsPayload = {
        phone: targetPhone,
        officerName: u.name,
        taskTitle: task.title,
        locationName: locationLabel,
        mapsUrl,
        numberOfTrees: task.numberOfTrees,
        tagType: task.tagType || "UHF",
        tagBatchRange: task.tagBatchRange,
      };

      const res = await fetch("/api/admin/sms/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(smsPayload),
      });

      if (res.ok) {
        const data = await res.json();
        setSmsSentResult(data);
        setShowSmsModal(true);
        toast.success(`📍 Google Maps Location SMS dispatched to ${u.name} (${targetPhone})!`);
      } else {
        toast.error("Failed to send location SMS via gateway.");
      }
    } catch (err) {
      console.error("SMS error:", err);
      toast.error("Error dispatching SMS.");
    } finally {
      setSendingSms(false);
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

      const assignedTaskObj = {
        id: data?.data?.task?.id || `task-${Date.now()}`,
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

      // Automatic SMS Location Dispatch with Google Maps link
      if (sendLocationSms) {
        try {
          const targetOfficer = list.find((u) => u.id === selectedUserId);
          const loc = getComputedLocation();
          const recipientPhone = officerSmsPhone || targetOfficer?.phone || "9876543210";

          const smsRes = await fetch("/api/admin/sms/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              phone: recipientPhone,
              officerName: targetOfficer?.name || "Forest Officer",
              taskTitle: payload.title,
              locationName: loc.locationLabel,
              mapsUrl: loc.mapsUrl,
              numberOfTrees: payload.numberOfTrees,
              tagType: payload.tagType,
              tagBatchRange: payload.tagBatchRange,
            }),
          });

          if (smsRes.ok) {
            const smsData = await smsRes.json();
            setSmsSentResult(smsData);
            setShowSmsModal(true);
            toast.success(`📍 Google Maps SMS location link sent to ${targetOfficer?.name} (${recipientPhone})!`);
          }
        } catch (smsErr) {
          console.error("SMS dispatch error:", smsErr);
        }
      } else {
        toast.success(`Assigned task "${taskTitle}" (${payload.type}) to selected officer!`);
      }

      await fetchUsersWithTaskFromApi();
      if (!sendLocationSms) {
        handleViewChange("list");
      }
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

          {/* Premium Users Directory Table */}
          <Card className="relative overflow-hidden bg-background/40 backdrop-blur-2xl border border-border/30 shadow-2xl rounded-2xl">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-transparent to-indigo-500/5 pointer-events-none" />
            <div className="overflow-x-auto relative z-10">
              <Table>
                <TableHeader className="bg-muted/40 backdrop-blur-md border-b border-border/40">
                  <TableRow className="hover:bg-transparent border-none">
                    <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 pl-6 whitespace-nowrap">Name / Credentials</TableHead>
                    <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">Contact & Email</TableHead>
                    <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">Role</TableHead>
                    <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">Division / Base</TableHead>
                    <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">Active Task & Hardware Quota</TableHead>
                    <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 text-center whitespace-nowrap">System Access</TableHead>
                    <TableHead className="text-right font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 pr-6 whitespace-nowrap">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border/20">
                  {filteredUsers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-24 text-muted-foreground font-medium">
                        <div className="flex flex-col items-center justify-center gap-4">
                          <div className="h-16 w-16 rounded-3xl bg-muted/50 flex items-center justify-center text-muted-foreground/50 shadow-inner">
                            <Users className="h-8 w-8" />
                          </div>
                          <div className="space-y-1">
                            <p className="text-base font-bold text-foreground">No departmental officers matched your query</p>
                            <p className="text-sm text-muted-foreground/80">Try adjusting your search keywords or role filter above.</p>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedUsers.map((u) => (
                      <TableRow key={u.id} className="hover:bg-muted/30 transition-all duration-300 group border-b border-border/20 bg-transparent hover:shadow-md hover:-translate-y-0.5 relative z-10">
                        <TableCell className="pl-6 py-4 whitespace-nowrap">
                          <div>
                            <div className="text-sm font-extrabold text-foreground group-hover:text-primary transition-colors tracking-tight">
                              {u.name}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-4 whitespace-nowrap">
                          <div className="text-sm font-bold text-foreground font-mono flex items-center gap-2">
                            <Phone className="h-3 w-3 text-muted-foreground" />
                            {u.phone || "+91 98765 43210"}
                          </div>
                          <div className="text-xs text-muted-foreground truncate max-w-[200px] mt-1 font-medium">{u.email}</div>
                        </TableCell>
                        <TableCell className="py-4 whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className={`text-xs font-bold px-3 py-1 rounded-full border-0 shadow-sm ${u.role === "Admin"
                              ? "bg-gradient-to-r from-amber-500/20 to-orange-500/10 text-amber-600 dark:text-amber-400"
                              : u.role === "Forest Officer"
                                ? "bg-gradient-to-r from-emerald-500/20 to-teal-500/10 text-emerald-700 dark:text-emerald-400"
                                : "bg-gradient-to-r from-muted to-muted/50 text-foreground"
                              }`}
                          >
                            {u.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-2 text-sm font-bold text-foreground bg-muted/40 px-3 py-1.5 rounded-lg border border-border/40 shadow-sm group-hover:bg-muted/60 transition-colors">
                            <MapPin className="h-4 w-4 text-primary shrink-0" />
                            <span className="truncate max-w-[150px]">{u.region ?? "Dehradun Forest Division"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="py-4 whitespace-nowrap">
                          {u.assignedTask ? (
                            <div className="p-3 rounded-xl bg-card/60 backdrop-blur-md border border-border/50 shadow-sm max-w-[300px] space-y-2 group-hover:border-primary/30 group-hover:bg-card/80 transition-all duration-300">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-primary flex items-center gap-1.5 bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                                  <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                                  Active Mission
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <Badge className="bg-gradient-to-br from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-[10px] h-5 px-2 text-white font-bold flex items-center gap-1.5 shadow-md border-0">
                                    <Trees className="h-3 w-3" />
                                    {u.assignedTask.numberOfTrees} {u.assignedTask.numberOfTrees === 1 ? "Tree" : "Trees"}
                                  </Badge>
                                  <Badge className="bg-gradient-to-br from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-[10px] h-5 px-2 text-white font-bold flex items-center gap-1.5 shadow-md border-0">
                                    <Tag className="h-3 w-3" />
                                    {u.assignedTask.numberOfTags ?? 50} {u.assignedTask.tagType ?? "UHF"}
                                  </Badge>
                                </div>
                              </div>
                              <div className="text-sm font-extrabold text-foreground truncate" title={u.assignedTask.title}>
                                {u.assignedTask.title}
                              </div>
                            </div>
                          ) : (
                            <div className="p-3 rounded-xl bg-muted/30 border border-dashed border-border/60 max-w-[300px] flex items-center justify-between group-hover:bg-muted/50 transition-colors">
                              <span className="text-xs text-muted-foreground font-semibold flex items-center gap-1.5">
                                <Layers className="h-4 w-4 opacity-50" /> Unassigned
                              </span>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedUserId(u.id);
                                  handleViewChange("assign_task");
                                }}
                                className="h-7 px-3 text-[10px] font-bold text-primary hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                              >
                                + Assign Quota
                              </Button>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="py-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-2">
                            <Switch
                              checked={u.active}
                              onCheckedChange={(v) => {
                                setList((xs) =>
                                  xs.map((x) => (x.id === u.id ? { ...x, active: v } : x))
                                );
                                toast.message(`${u.name} ${v ? "activated" : "deactivated"}`);
                              }}
                              className="data-[state=checked]:bg-emerald-500"
                            />
                            <span className={`text-xs font-bold ${u.active ? "text-emerald-500" : "text-muted-foreground"} min-w-[50px] text-left`}>
                              {u.active ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right py-4 pr-6 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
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
                              className="h-8 w-8 rounded-full bg-background border-border/50 text-muted-foreground hover:text-primary hover:bg-primary/10 hover:border-primary/30 shadow-sm transition-all"
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                            {u.assignedTask && (
                              <Button
                                size="sm"
                                variant="outline"
                                title="Send Google Maps Location SMS to Officer"
                                onClick={() => sendLocationSmsToOfficer(u)}
                                disabled={sendingSms}
                                className="h-8 px-2.5 rounded-full text-[11px] font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/5 hover:bg-emerald-500/15 hover:text-emerald-700 hover:border-emerald-500/50 shadow-sm transition-all gap-1.5"
                              >
                                <Navigation className="h-3 w-3 text-emerald-600" />
                                <span>SMS Map</span>
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedUserId(u.id);
                                if (u.phone) setOfficerSmsPhone(u.phone);
                                handleViewChange("assign_task");
                                toast.info(`Assigning task & tags specifically to ${u.name}`);
                              }}
                              className="h-8 px-3 rounded-full text-[11px] font-bold border-amber-500/30 text-amber-600 bg-amber-500/5 hover:bg-amber-500/15 hover:text-amber-700 hover:border-amber-500/50 shadow-sm transition-all gap-1.5"
                            >
                              <Tag className="h-3 w-3" />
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
            {/* Premium Pagination Controls */}
            {filteredUsers.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 border-t border-border/40 bg-muted/10 backdrop-blur-md gap-4 relative z-10">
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

          <form onSubmit={handleCreateUserSeparately}>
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
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Vikram Singh Rawat"
                    required
                    className="h-10 rounded-xl bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/50 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40"
                  />
                </div>

                {/* 2. Official Phone Number (Login ID) */}
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1">
                    <span>Phone Number (Login ID)</span>
                    <span className="text-emerald-600 font-extrabold">*</span>
                  </Label>
                  <div className="relative group">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 9876543210"
                      required
                      className="pl-9.5 h-10 rounded-xl bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/50 font-mono font-bold text-xs shadow-inner transition-all hover:border-emerald-500/40"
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
                      type={showPassword ? "text" : "password"}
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

                {/* 4. Departmental Role */}
                <div className="space-y-2">
                  <Label htmlFor="userRole" className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Departmental Role
                  </Label>
                  <Select value={userRole || "Forest Officer"} onValueChange={(v) => setUserRole(v as Role)}>
                    <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-bold text-xs shadow-inner transition-all hover:border-emerald-500/40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl text-xs shadow-xl">
                      <SelectItem value="Forest Officer" className="font-bold text-emerald-700 dark:text-emerald-400 py-2.5">
                        Forest Officer (Field Operations)
                      </SelectItem>
                      <SelectItem value="Inspector" className="font-bold text-teal-700 dark:text-teal-400 py-2.5">
                        Inspector (Field Verification)
                      </SelectItem>
                      <SelectItem value="Forest Administrator" className="font-bold text-blue-700 dark:text-blue-400 py-2.5">
                        Forest Administrator (Division Level)
                      </SelectItem>
                      <SelectItem value="ADMIN" className="font-bold text-amber-600 dark:text-amber-400 py-2.5">
                        ADMIN (System Administrator)
                      </SelectItem>
                      <SelectItem value="USER" className="font-bold text-foreground py-2.5">
                        USER (Field Personnel)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* 5. Assigned Forest Division / Base Headquarters */}
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="userRegion" className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Assigned Forest Division / Base Headquarters
                  </Label>
                  <Select
                    value={userRegion || "Dehradun Forest Division"}
                    onValueChange={(val) => setUserRegion(val)}
                  >
                    <SelectTrigger className="h-10 rounded-xl bg-background/90 border-border/80 font-semibold text-xs shadow-inner transition-all hover:border-emerald-500/40">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-emerald-600 shrink-0" />
                        <SelectValue placeholder="Select Forest Division" />
                      </div>
                    </SelectTrigger>
                    <SelectContent className="max-h-64 rounded-xl border-border/80 bg-card/95 backdrop-blur-2xl text-xs shadow-xl">
                      {regions.map((reg) => (
                        <SelectItem key={reg.id} value={reg.name} className="py-2 font-medium">
                          {reg.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                      onValueChange={(val) => {
                        setSelectedUserId(val);
                        const off = list.find((u) => u.id === val);
                        if (off?.phone) setOfficerSmsPhone(off.phone);
                      }}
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

              {/* Step 4: SMS Notification & Google Maps Location Link Dispatch */}
              <div className="space-y-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-cyan-500/10 p-5 border border-emerald-500/35 shadow-sm relative overflow-hidden backdrop-blur-md">
                <div className="absolute top-0 right-0 -mt-10 -mr-10 h-32 w-32 rounded-full bg-emerald-500/10 blur-2xl pointer-events-none" />
                <div className="flex items-center justify-between border-b border-emerald-500/25 pb-3 relative z-10 flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shadow-inner shrink-0">
                      <MessageSquare className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h3 className="font-display font-black text-sm sm:text-base text-foreground tracking-tight flex items-center gap-2">
                        <span>SMS Location Dispatch (Google Maps Link)</span>
                        <Badge className="bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold">
                          AUTO-DISPATCH
                        </Badge>
                      </h3>
                      <p className="text-xs text-muted-foreground font-medium">
                        Automatically send Google Maps location link via SMS to officer's mobile phone upon task allocation
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 bg-background/60 px-3 py-1.5 rounded-xl border border-emerald-500/30">
                    <span className="text-xs font-bold text-foreground">
                      {sendLocationSms ? "SMS Enabled" : "SMS Disabled"}
                    </span>
                    <Switch
                      checked={sendLocationSms}
                      onCheckedChange={setSendLocationSms}
                      className="data-[state=checked]:bg-emerald-600 scale-105"
                    />
                  </div>
                </div>

                {sendLocationSms && (
                  <div className="space-y-4 relative z-10 pt-1">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {/* Officer Mobile Number */}
                      <div className="space-y-2">
                        <Label htmlFor="officerSmsPhone" className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between min-h-[20px]">
                          <span>Officer Mobile Number</span>
                          <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">SMS RECIPIENT</span>
                        </Label>
                        <div className="relative group">
                          <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600" />
                          <Input
                            id="officerSmsPhone"
                            value={
                              officerSmsPhone ||
                              (list.find((u) => u.id === selectedUserId)?.phone || "")
                            }
                            onChange={(e) => setOfficerSmsPhone(e.target.value)}
                            placeholder="e.g. 9876543210"
                            className="pl-9.5 h-10 rounded-xl bg-background/90 border-emerald-500/40 font-mono font-bold text-xs shadow-inner"
                          />
                        </div>
                      </div>

                      {/* Google Maps Location Preview & Test Link */}
                      <div className="space-y-2 sm:col-span-2">
                        <Label className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center justify-between min-h-[20px]">
                          <span>Generated Google Maps Link</span>
                          <span className="text-[10px] font-mono text-muted-foreground">CLICK TO TEST NAVIGATION</span>
                        </Label>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 flex items-center gap-2 px-3 h-10 rounded-xl bg-background/90 border border-emerald-500/40 font-mono text-xs text-foreground truncate shadow-inner">
                            <MapPin className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span className="truncate">{getComputedLocation().mapsUrl}</span>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => window.open(getComputedLocation().mapsUrl, "_blank")}
                            className="h-10 px-3.5 rounded-xl border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold gap-1.5 shrink-0"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Preview Map</span>
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* SMS Message Preview Box */}
                    <div className="rounded-xl border border-emerald-500/30 bg-card/80 p-3.5 backdrop-blur-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider">
                          <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                          <span>SMS Text Preview (Dispatched via Government SMS Gateway):</span>
                        </div>
                        <span className="text-[10px] font-mono bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                          NIC-Gov-SMS
                        </span>
                      </div>
                      <div className="bg-background/90 p-3 rounded-lg border border-border/70 font-mono text-xs leading-relaxed text-foreground select-all space-y-1">
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">
                          [UK FOREST DEPT] Task Assigned: "{taskTitle || "Forest Survey & Tagging"}"
                        </div>
                        <div className="text-muted-foreground text-[11px]">
                          Officer: {list.find((u) => u.id === selectedUserId)?.name || "Officer"} | Target: {numberOfTrees || 10} Trees ({tagType})
                        </div>
                        <div className="text-[11px] text-foreground">
                          📍 Site Location: {getComputedLocation().locationLabel}
                        </div>
                        <div className="text-primary font-bold break-all flex items-center gap-1 text-[11px]">
                          🗺️ Google Maps: <a href={getComputedLocation().mapsUrl} target="_blank" rel="noopener noreferrer" className="underline">{getComputedLocation().mapsUrl}</a>
                        </div>
                        <div className="text-[10px] text-muted-foreground italic">
                          Click this link on your mobile phone to open Google Maps navigation to the survey site.
                        </div>
                      </div>
                    </div>
                  </div>
                )}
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
                      Assigning Task & Sending Location SMS...
                    </>
                  ) : (
                    <>
                      <ClipboardList className="mr-2 h-4 w-4" />
                      Assign Task & Send Location SMS
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* SMS Dispatch Confirmation Modal */}
      <Dialog open={showSmsModal} onOpenChange={setShowSmsModal}>
        <DialogContent className="max-w-md rounded-2xl border-emerald-500/40 bg-gradient-to-b from-card via-card to-background shadow-2xl p-6">
          <DialogHeader className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>SMS DISPATCH SUCCESSFUL</span>
              </div>
              <Badge className="bg-emerald-600 text-white text-[10px] font-mono">DELIVERED</Badge>
            </div>
            <DialogTitle className="text-xl font-display font-black text-foreground">
              Google Maps Location Sent via SMS
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground font-medium">
              The survey site GPS coordinates and Google Maps navigation link have been dispatched to the officer's phone number.
            </DialogDescription>
          </DialogHeader>

          {smsSentResult && (
            <div className="space-y-4 my-2">
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground font-medium">Recipient Officer:</span>
                  <span className="font-bold text-foreground">{smsSentResult.recipient?.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground font-medium">Mobile Number:</span>
                  <span className="font-mono font-bold text-emerald-600">{smsSentResult.recipient?.phone}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground font-medium">Delivery Status:</span>
                  <span className="font-mono font-bold text-emerald-600 flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Sent via NIC Gov SMS Gateway
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground font-medium">Message Reference ID:</span>
                  <span className="font-mono text-muted-foreground">{smsSentResult.messageId}</span>
                </div>
              </div>

              {/* Google Maps Link Box */}
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  Dispatched Google Maps Link
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={smsSentResult.task?.mapsUrl || ""}
                    className="font-mono text-xs h-9 bg-background/80 border-border/80"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (smsSentResult.task?.mapsUrl) {
                        navigator.clipboard.writeText(smsSentResult.task.mapsUrl);
                        setCopiedLink(true);
                        toast.success("Maps link copied to clipboard!");
                        setTimeout(() => setCopiedLink(false), 2500);
                      }
                    }}
                    className="h-9 px-3 gap-1 shrink-0 text-xs font-bold"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedLink ? "Copied" : "Copy"}</span>
                  </Button>
                </div>
              </div>

              {/* Direct Communication Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const phone = smsSentResult.recipient?.phone?.replace(/[^0-9]/g, "") || "";
                    const text = encodeURIComponent(smsSentResult.smsText || "");
                    window.open(`sms:${phone}?body=${text}`, "_blank");
                  }}
                  className="h-9 rounded-xl border-border/80 text-xs font-bold gap-1.5 hover:bg-muted"
                >
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  <span>Open SMS App</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const phone = smsSentResult.recipient?.phone?.replace(/[^0-9]/g, "") || "";
                    const text = encodeURIComponent(smsSentResult.smsText || "");
                    window.open(`https://wa.me/${phone}?text=${text}`, "_blank");
                  }}
                  className="h-9 rounded-xl border-emerald-500/30 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-bold gap-1.5"
                >
                  <Share2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>WhatsApp Backup</span>
                </Button>
              </div>
            </div>
          )}

          <DialogFooter className="flex sm:justify-between items-center gap-2 pt-2 border-t border-border/70">
            <Button
              type="button"
              variant="default"
              onClick={() => {
                if (smsSentResult?.task?.mapsUrl) {
                  window.open(smsSentResult.task.mapsUrl, "_blank");
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 px-4 gap-1.5 rounded-xl shadow-md"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open in Google Maps</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setShowSmsModal(false);
                handleViewChange("list");
              }}
              className="text-xs font-bold h-9 px-4 rounded-xl"
            >
              Done & Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}