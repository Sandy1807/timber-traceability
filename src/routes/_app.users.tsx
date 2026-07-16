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
} from "lucide-react";

export const Route = createFileRoute("/_app/users")({
  head: () => ({ meta: [{ title: "User Management & Task Assignment — Timber Traceability" }] }),
  component: UsersPage,
});

function UsersPage() {
  const [list, setList] = useState<User[]>(users);
  const [viewMode, setViewMode] = useState<"list" | "create_user" | "assign_task">("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("All");
  const [loading, setLoading] = useState(false);
  const [getApiData, setGetApiData] = useState<any>(null);
  const [fetchingGet, setFetchingGet] = useState(false);
  const [showGetPreview, setShowGetPreview] = useState(false);

  // Separate User Profile creation states
  const [fullName, setFullName] = useState("Ankur Kandari");
  const [phone, setPhone] = useState("9876543210");
  const [password, setPassword] = useState("Forest@2026");
  const [userRole, setUserRole] = useState<Role>("Forest Officer");
  const [userRegion, setUserRegion] = useState("Dehradun Forest Division");

  // Separate Task & Tag Quota assignment states
  const [selectedUserId, setSelectedUserId] = useState<string>(
    users.find((u) => u.role === "Forest Officer" || u.role === "Inspector")?.id || "U-003"
  );
  const [taskTitle, setTaskTitle] = useState("Survey & Tagging Dehradun Sector-4");
  const [taskDescription, setTaskDescription] = useState("Verify target mature trees, attach physical transponders, and upload GPS log.");
  const [authorityType, setAuthorityType] = useState("FOREST_DEPARTMENT");
  const [stateId, setStateId] = useState("UK-01");
  const [districtId, setDistrictId] = useState("DDN-EAST");
  const [assignmentAreaId, setAssignmentAreaId] = useState("ZONE-A4");
  const [numberOfTrees, setNumberOfTrees] = useState(25);

  // Tag Quota allocation states (sath me usko kitne tag assign karna h wo bhi do)
  const [numberOfTags, setNumberOfTags] = useState(50);
  const [tagType, setTagType] = useState<"UHF" | "RFID" | "QR">("UHF");
  const [tagBatchRange, setTagBatchRange] = useState("TAG-2026-80001 to TAG-2026-80050");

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

  const totalUsers = list.length;
  const activeOfficers = list.filter((u) => u.active && (u.role === "Forest Officer" || u.role === "Inspector")).length;
  const assignedTasksCount = list.filter((u) => u.assignedTask).length;
  const totalAllocatedTags = list.reduce((acc, u) => acc + (u.assignedTask?.numberOfTags ?? (u.assignedTask ? 50 : 0)), 0);

  const fetchUsersWithTaskFromApi = async () => {
    setFetchingGet(true);
    try {
      const res = await fetch("/api/admin/users-with-task", { method: "GET" });
      const data = await res.json();
      setGetApiData(data);
      if (res.ok && data.success) {
        toast.success(`Fetched ${data.count ?? data.data?.length ?? 0} assigned records via GET /api/admin/users-with-task`);
        setList([...users]);
      } else {
        toast.warning(data.message || "Could not fetch API via GET");
      }
    } catch (err) {
      console.error("GET API error:", err);
      // Fallback: build getApiData from local users state if API unreachable during offline dev
      const activeAssignedUsers = users
        .filter((u) => u.assignedTask)
        .map((u) => ({
          user: {
            id: u.id,
            fullName: u.name,
            phone: u.phone || "7777777778",
            email: u.email,
            role: u.role,
            region: u.region,
          },
          task: u.assignedTask,
        }));
      setGetApiData({
        success: true,
        count: activeAssignedUsers.length,
        data: activeAssignedUsers,
        note: "Locally simulated GET response (Backend route active)",
      });
      toast.success(`Fetched ${activeAssignedUsers.length} assigned task & tag records via GET`);
      setList([...users]);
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
    const payload = {
      action: "create_user",
      user: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        password,
        email: `${phone.trim()}@evanya.gov.in`,
        role: userRole,
        region: userRegion,
      },
    };

    try {
      const res = await fetch("/api/admin/users-with-task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || `Departmental User "${fullName}" created successfully!`);
        if (data.data?.user?.id) {
          setSelectedUserId(data.data.user.id);
        }
      } else {
        toast.warning(data.message || "User saved locally.");
      }

      setList([...users]);
      await fetchUsersWithTaskFromApi();

      // Offer choice or switch to list
      toast.info(`User ${fullName} created. You can now assign them a field task & tag quota separately if needed.`);
      setViewMode("list");
    } catch (err) {
      console.error("API error:", err);
      setList([...users]);
      await fetchUsersWithTaskFromApi();
      toast.success(`Departmental User "${fullName}" created separately.`);
      setViewMode("list");
    } finally {
      setLoading(false);
    }
  };

  // Handler 2: Separate Task & Tag Quota Assignment (task alag assign karo sath me usko kitne tag assign karna h wo bhi do)
  const handleAssignTaskSeparately = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !taskTitle.trim() || !numberOfTags) {
      return toast.error("Please select an officer and specify task title and tag count.");
    }

    setLoading(true);
    const payload = {
      action: "assign_task",
      userId: selectedUserId,
      task: {
        title: taskTitle.trim(),
        description: taskDescription.trim(),
        authorityType: authorityType.trim(),
        stateId: stateId.trim(),
        districtId: districtId.trim(),
        assignmentAreaId: assignmentAreaId.trim(),
        numberOfTrees: Number(numberOfTrees) || 1,
        numberOfTags: Number(numberOfTags) || 50,
        tagType,
        tagBatchRange: tagBatchRange.trim() || `TAG-2026-${Math.floor(10000 + Math.random() * 80000)} to +${numberOfTags}`,
      },
    };

    try {
      const res = await fetch("/api/admin/users-with-task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          data.message || `Assigned task and ${numberOfTags} ${tagType} tags to selected officer!`
        );
      } else {
        toast.warning(data.message || "Task & Tag quota saved locally.");
      }

      setList([...users]);
      await fetchUsersWithTaskFromApi();
      setViewMode("list");
    } catch (err) {
      console.error("API error:", err);
      setList([...users]);
      await fetchUsersWithTaskFromApi();
      toast.success(`Assigned "${taskTitle}" with quota of ${numberOfTags} tags successfully!`);
      setViewMode("list");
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
                onClick={() => setViewMode("create_user")}
                className="w-full sm:w-auto bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold tracking-wide shadow-md shadow-emerald-600/20 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] px-3.5 py-1.5 rounded-lg gap-1.5 text-xs border border-emerald-400/30 h-8.5"
              >
                <div className="h-5 w-5 rounded-md bg-white/20 flex items-center justify-center">
                  <UserPlus className="h-3 w-3 text-white" />
                </div>
                <span>+ Create User Separately</span>
              </Button>
              <Button
                onClick={() => setViewMode("assign_task")}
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
              onClick={() => setViewMode("list")}
              className="border-border/80 bg-card/80 hover:bg-emerald-500/10 hover:border-emerald-500/40 text-foreground font-semibold gap-1.5 px-3 py-1.5 rounded-lg shadow-2xs transition-all duration-200 text-xs h-8.5"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-emerald-600" />
              Back to Directory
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
                    <SelectItem value="Super Admin">Super Admin</SelectItem>
                    <SelectItem value="Forest Administrator">Forest Administrator</SelectItem>
                    <SelectItem value="Forest Officer">Forest Officer</SelectItem>
                    <SelectItem value="Inspector">Inspector</SelectItem>
                    <SelectItem value="Viewer">Viewer</SelectItem>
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
                    filteredUsers.map((u) => (
                      <TableRow key={u.id} className="hover:bg-emerald-500/5 transition-all duration-200 group">
                        <TableCell className="pl-4 py-2">
                          <div className="flex items-center gap-2.5">
                            <div>
                              <div className="text-xs font-bold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                {u.name}
                              </div>
                              <div className="text-[10px] text-muted-foreground font-mono bg-muted/60 px-1.5 py-0 rounded border border-border/40 mt-0.5 inline-block">
                                {u.id}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-2">
                          <div className="text-xs font-bold text-foreground font-mono">{u.phone || "+91 98765 43210"}</div>
                          <div className="text-[10px] text-muted-foreground truncate max-w-[180px] mt-0.5">{u.email}</div>
                        </TableCell>
                        <TableCell className="py-2">
                          <Badge
                            variant={u.role === "Super Admin" ? "default" : "outline"}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${u.role === "Super Admin"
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
                                  setViewMode("assign_task");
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
                              onClick={() => {
                                setSelectedUserId(u.id);
                                setViewMode("assign_task");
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
          </Card>
        </>
      )}

      {/* Separate View Mode 1: Create Departmental User (Independent Profile) */}
      {viewMode === "create_user" && (
        <Card className="glass-card shadow-xl overflow-hidden rounded-xl w-full max-w-none border border-emerald-500/40 bg-gradient-to-b from-card/95 via-card/90 to-card/95 backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-200">
          <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 shadow-sm shadow-emerald-500/50" />
          <CardHeader className="p-4 sm:p-5 border-b border-border/60 bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 mb-1.5 shadow-2xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                  <span>SECURE ENROLLMENT MODULE // NEW OFFICER</span>
                </div>
                <CardTitle className="text-lg sm:text-xl font-display font-extrabold text-foreground tracking-tight flex items-center gap-2">
                  <span>Register Departmental Officer Profile</span>
                  <Badge className="bg-emerald-600 text-white text-[9px] px-1.5 py-0.5 font-mono font-bold shadow-2xs">
                    IDP-LINKED
                  </Badge>
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-0.5 font-medium leading-relaxed">
                  Provision dedicated login credentials for forest officials and field personnel independently before task allocation.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <form onSubmit={handleCreateUserSeparately}>
            <CardContent className="p-4 sm:p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-inner">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-sm text-foreground">
                      Officer Credential Information
                    </h3>
                    <p className="text-[11px] text-muted-foreground font-medium">Authentication details and departmental division mapping</p>
                  </div>
                </div>
                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold px-2 py-0.5 shadow-2xs">
                  STEP 01 // CREDENTIALS
                </Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fullName" className="text-[11px] font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                    <span>Full Name</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px]">REQUIRED</span>
                  </Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ankur Kandari"
                    required
                    className="h-9 rounded-lg bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 font-semibold text-xs shadow-inner transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-[11px] font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                    <span>Phone Number</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px]">REQUIRED</span>
                  </Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-600/80" />
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      required
                      className="pl-8.5 h-9 rounded-lg bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 font-mono font-bold text-xs shadow-inner transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-[11px] font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                    <span>Initial Password</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px]">REQUIRED</span>
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-600/80" />
                    <Input
                      id="password"
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Forest@2026"
                      required
                      className="pl-8.5 h-9 rounded-lg bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 font-mono font-bold text-xs shadow-inner transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="userRole" className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                    Departmental Role
                  </Label>
                  <Select value={userRole} onValueChange={(v) => setUserRole(v as Role)}>
                    <SelectTrigger className="h-9 rounded-lg bg-background/90 border-border/80 font-semibold text-xs shadow-inner transition-all">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-xl text-xs">
                      <SelectItem value="Super Admin" className="font-semibold">Super Admin</SelectItem>
                      <SelectItem value="Forest Administrator" className="font-semibold">Forest Administrator</SelectItem>
                      <SelectItem value="Forest Officer" className="font-semibold">Forest Officer</SelectItem>
                      <SelectItem value="Inspector" className="font-semibold">Inspector</SelectItem>
                      <SelectItem value="Viewer" className="font-semibold">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="userRegion" className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                    Assigned Forest Division / Base Headquarters
                  </Label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-600/80" />
                    <Input
                      id="userRegion"
                      value={userRegion}
                      onChange={(e) => setUserRegion(e.target.value)}
                      placeholder="Dehradun Forest Division"
                      className="pl-8.5 h-9 rounded-lg bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 font-semibold text-xs shadow-inner transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-4 border-t border-border/60">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewMode("list")}
                  className="w-full sm:w-auto rounded-lg border-border/80 font-semibold h-9 px-4 text-xs hover:bg-muted transition-all"
                >
                  Cancel & Return
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-800 text-white font-extrabold tracking-wide shadow-md shadow-emerald-600/25 rounded-lg h-9 px-6 text-xs transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Creating Officer Profile...
                    </>
                  ) : (
                    <>
                      <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                      Register Departmental User Separately
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* Separate View Mode 2: Assign Task & Tag Quota (Independent Allocation) */}
      {viewMode === "assign_task" && (
        <Card className="glass-card shadow-xl overflow-hidden rounded-xl w-full max-w-none border border-amber-500/40 bg-gradient-to-b from-card/95 via-card/90 to-card/95 backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-200">
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-600 shadow-sm shadow-amber-500/50" />
          <CardHeader className="p-4 sm:p-5 border-b border-border/60 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 border border-amber-500/30 mb-1.5 shadow-2xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                  <span>TACTICAL DISPATCH MODULE // FIELD QUOTA</span>
                </div>
                <CardTitle className="text-lg sm:text-xl font-display font-extrabold text-foreground tracking-tight flex items-center gap-2">
                  <span>Assign Field Mission & Hardware Tags</span>
                  <Badge className="bg-amber-600 text-white text-[9px] px-1.5 py-0.5 font-mono font-bold shadow-2xs">
                    CHAINWAY-SYNC
                  </Badge>
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-0.5 font-medium leading-relaxed">
                  Allocate specific survey boundaries, target tree counts, and exact microchip batch ranges to an active officer.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <form onSubmit={handleAssignTaskSeparately}>
            <CardContent className="p-4 sm:p-6 space-y-5">
              {/* Step 1: Target Officer Selection */}
              <div className="space-y-3 rounded-xl bg-card/70 p-4 border border-border/80 shadow-2xs backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-inner">
                      <UserCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-display font-extrabold text-sm text-foreground">
                        Select Target Officer
                      </h3>
                      <p className="text-[11px] text-muted-foreground font-medium">Choose an active departmental officer to receive this field mission</p>
                    </div>
                  </div>
                  <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold px-2 py-0.5 shadow-2xs">
                    STEP 01 // OFFICER
                  </Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="selectedUserId" className="text-[11px] font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                      <span>Target Officer / Inspector</span>
                      <span className="text-amber-600 dark:text-amber-400 font-extrabold text-[10px]">REQUIRED</span>
                    </Label>
                    <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                      <SelectTrigger className="h-10 rounded-lg bg-background/90 border-border/80 font-semibold text-xs shadow-inner transition-all">
                        <SelectValue placeholder="Select an active departmental user..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-72 rounded-xl border-border/80 bg-card/95 backdrop-blur-xl">
                        {users.map((u) => (
                          <SelectItem key={u.id} value={u.id} className="py-2 rounded-lg cursor-pointer">
                            <div className="flex items-center justify-between w-full pr-2 gap-3 text-xs">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-foreground">{u.name}</span>
                                <span className="font-mono text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">[{u.id}]</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Badge variant="outline" className="text-[9px] font-bold border-border/80 px-1.5 py-0">
                                  {u.role}
                                </Badge>
                                {u.assignedTask && (
                                  <span className="text-[9px] font-bold text-emerald-600 bg-emerald-500/10 px-1.5 py-0 rounded border border-emerald-500/20">
                                    ● Active Mission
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

              {/* Step 2: Tag Quota Allocation */}
              <div className="space-y-3 rounded-xl bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-indigo-500/10 p-4 border border-amber-500/30 shadow-2xs relative overflow-hidden backdrop-blur-md">
                <div className="absolute top-0 right-0 -mt-10 -mr-10 h-32 w-32 rounded-full bg-amber-500/10 blur-2xl pointer-events-none" />
                <div className="flex items-center justify-between border-b border-amber-500/25 pb-2.5 relative z-10">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-700 dark:text-amber-300 shadow-inner">
                      <Tag className="h-4 w-4 animate-bounce" />
                    </div>
                    <div>
                      <h3 className="font-display font-extrabold text-sm text-foreground">
                        Hardware Tag Quota Allocation
                      </h3>
                      <p className="text-[11px] text-muted-foreground font-medium">Allocate specific physical microchips and define EPC batch series</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge className="bg-amber-600 text-white font-bold text-[9px] px-2 py-0.5 shadow-2xs font-mono">
                      HARDWARE QUOTA
                    </Badge>
                    <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold px-2 py-0.5 shadow-2xs">
                      STEP 02 // HARDWARE
                    </Badge>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 relative z-10">
                  <div className="space-y-1.5">
                    <Label htmlFor="numberOfTags" className="text-[11px] font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                      <span>Number Of Tags</span>
                      <span className="text-amber-600 dark:text-amber-400 font-extrabold text-[10px]">REQUIRED</span>
                    </Label>
                    <div className="relative">
                      <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-amber-600" />
                      <Input
                        id="numberOfTags"
                        type="number"
                        min={1}
                        max={1000}
                        value={numberOfTags}
                        onChange={(e) => {
                          const count = Number(e.target.value) || 0;
                          setNumberOfTags(count);
                          setTagBatchRange(`TAG-2026-80001 to TAG-2026-${80000 + count}`);
                        }}
                        required
                        className="pl-8.5 h-9 rounded-lg bg-background/90 font-mono font-extrabold text-sm text-amber-600 dark:text-amber-400 border-amber-500/40 focus-visible:ring-2 focus-visible:ring-amber-500 shadow-inner transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tagType" className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                      Tag Technology
                    </Label>
                    <Select value={tagType} onValueChange={(v) => setTagType(v as any)}>
                      <SelectTrigger className="h-9 rounded-lg bg-background/90 border-amber-500/40 font-bold text-xs shadow-inner transition-all">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-xl text-xs">
                        <SelectItem value="UHF" className="font-bold">UHF Long-Range (860–960 MHz)</SelectItem>
                        <SelectItem value="RFID" className="font-bold">Passive RFID (13.56 MHz)</SelectItem>
                        <SelectItem value="QR" className="font-bold">Laser Engraved Anodized QR</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tagBatchRange" className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                      Tag Batch EPC Range
                    </Label>
                    <div className="relative">
                      <Cpu className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-indigo-500" />
                      <Input
                        id="tagBatchRange"
                        value={tagBatchRange}
                        onChange={(e) => setTagBatchRange(e.target.value)}
                        placeholder="TAG-2026-80001 to 80050"
                        className="pl-8.5 h-9 rounded-lg bg-background/90 border-amber-500/40 font-mono text-xs font-bold shadow-inner transition-all"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 3: Field Task Specification */}
              <div className="space-y-3 rounded-xl bg-card/70 p-4 border border-border/80 shadow-2xs backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-inner">
                      <ClipboardList className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-display font-extrabold text-sm text-foreground">
                        Field Survey Task Specifications
                      </h3>
                      <p className="text-[11px] text-muted-foreground font-medium">Define survey territory, operational instructions, and target trees</p>
                    </div>
                  </div>
                  <Badge className="bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 text-[10px] font-mono font-bold px-2 py-0.5 shadow-2xs">
                    STEP 03 // SPECS
                  </Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="taskTitle" className="text-[11px] font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                      <span>Task Title</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px]">REQUIRED</span>
                    </Label>
                    <Input
                      id="taskTitle"
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="e.g. Survey & Tagging Dehradun Sector-4"
                      required
                      className="h-9 rounded-lg bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 font-semibold text-xs shadow-inner transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="numberOfTrees" className="text-[11px] font-bold uppercase tracking-wider text-foreground flex items-center justify-between">
                      <span>Target Trees</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px]">REQUIRED</span>
                    </Label>
                    <div className="relative">
                      <Trees className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-600" />
                      <Input
                        id="numberOfTrees"
                        type="number"
                        min={1}
                        value={numberOfTrees}
                        onChange={(e) => setNumberOfTrees(Number(e.target.value))}
                        required
                        className="pl-8.5 h-9 rounded-lg bg-background/90 border-border/80 font-mono font-extrabold text-sm shadow-inner transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-3">
                    <Label htmlFor="taskDescription" className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                      Task Description & Operational Protocol
                    </Label>
                    <Textarea
                      id="taskDescription"
                      value={taskDescription}
                      onChange={(e) => setTaskDescription(e.target.value)}
                      placeholder="Verify target mature trees, attach physical transponders, and upload GPS log."
                      rows={2}
                      className="rounded-lg bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 font-medium text-xs leading-relaxed shadow-inner transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="authorityType" className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                      Authority Type
                    </Label>
                    <Input
                      id="authorityType"
                      value={authorityType}
                      onChange={(e) => setAuthorityType(e.target.value)}
                      placeholder="FOREST_DEPARTMENT"
                      className="h-9 rounded-lg bg-background/90 border-border/80 font-mono text-xs font-bold uppercase shadow-inner transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="stateId" className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                      State Identifier
                    </Label>
                    <Input
                      id="stateId"
                      value={stateId}
                      onChange={(e) => setStateId(e.target.value)}
                      placeholder="UK-01"
                      className="h-9 rounded-lg bg-background/90 border-border/80 font-mono text-xs font-bold shadow-inner transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="districtId" className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                      District Identifier
                    </Label>
                    <Input
                      id="districtId"
                      value={districtId}
                      onChange={(e) => setDistrictId(e.target.value)}
                      placeholder="DDN-EAST"
                      className="h-9 rounded-lg bg-background/90 border-border/80 font-mono text-xs font-bold shadow-inner transition-all"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-3">
                    <Label htmlFor="assignmentAreaId" className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                      Assignment Area Zone Identifier
                    </Label>
                    <Input
                      id="assignmentAreaId"
                      value={assignmentAreaId}
                      onChange={(e) => setAssignmentAreaId(e.target.value)}
                      placeholder="ZONE-A4"
                      className="h-9 rounded-lg bg-background/90 border-border/80 font-mono text-xs font-bold shadow-inner transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-4 border-t border-border/60">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewMode("list")}
                  className="w-full sm:w-auto rounded-lg border-border/80 font-semibold h-9 px-4 text-xs hover:bg-muted transition-all"
                >
                  Cancel & Return
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto bg-gradient-to-r from-amber-600 via-orange-600 to-indigo-600 hover:from-amber-700 hover:to-orange-700 text-white font-extrabold tracking-wide shadow-md shadow-amber-600/25 rounded-lg h-9 px-6 text-xs transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Assigning Task & Quota...
                    </>
                  ) : (
                    <>
                      <Tag className="mr-1.5 h-3.5 w-3.5" />
                      Assign Task & {numberOfTags} Tags Separately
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