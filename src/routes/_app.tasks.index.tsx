import { API_BASE_URL } from "@/lib/api-client";
import { extractTreeCoords, fetchAllTreeEntries } from "@/lib/tree-records";
import { getCanonicalAreaGroupName, resolveTreeLocationLabels } from "@/lib/tree-location";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, StatusBadge } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import {
  ClipboardList,
  Search,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  Tag,
  Trees,
  MapPin,
  Plus,
  Radio,
  Cpu,
  QrCode,
  ArrowRight,
  RefreshCw,
  Filter,
  Activity,
  Layers,
  FileText,
  Trash2,
  Loader2,
} from "lucide-react";

export const Route = createFileRoute("/_app/tasks/")({
  head: () => ({ meta: [{ title: "View Tasks & Field Operations — Timber Traceability" }] }),
  component: TasksPage,
});

interface TacticalTask {
  id: string;
  title: string;
  description: string;
  assignedOfficer: string;
  officerId: string;
  region: string;
  registeredCount: number;
  numberOfTrees: number;
  numberOfTags: number;
  tagType: "UHF" | "RFID" | "QR";
  tagBatchRange: string;
  status: "In Progress" | "Completed" | "Pending Calibration" | "Urgent Survey";
  progressPercent: number;
  assignedAt: string;
  deadline: string;
}

function applyAreaTreeProgress(
  rawTasks: TacticalTask[],
  areaTreeCounts: Map<string, number>,
): TacticalTask[] {
  if (rawTasks.length === 0 || areaTreeCounts.size === 0) return rawTasks;

  const groupedIndices = new Map<string, number[]>();
  rawTasks.forEach((task, idx) => {
    const groupKey = getCanonicalAreaGroupName(task.region || "").toLowerCase();
    if (!groupKey || groupKey === "—") return;
    const list = groupedIndices.get(groupKey);
    if (list) list.push(idx);
    else groupedIndices.set(groupKey, [idx]);
  });

  const bonusByIndex = new Map<number, number>();
  groupedIndices.forEach((indices, groupKey) => {
    const totalAreaTrees = areaTreeCounts.get(groupKey) ?? 0;
    if (totalAreaTrees <= 0) return;

    const sumOwnCount = indices.reduce((sum, idx) => sum + rawTasks[idx].registeredCount, 0);
    let surplus = Math.max(0, totalAreaTrees - sumOwnCount);
    if (surplus <= 0) return;

    const incompleteOrder = indices
      .filter((idx) => {
        const task = rawTasks[idx];
        return task.status !== "Completed" && task.numberOfTrees > task.registeredCount;
      })
      .sort((a, b) => {
        const ta = new Date(rawTasks[a].assignedAt || 0).getTime() || 0;
        const tb = new Date(rawTasks[b].assignedAt || 0).getTime() || 0;
        return ta - tb;
      });

    for (const idx of incompleteOrder) {
      if (surplus <= 0) break;
      const task = rawTasks[idx];
      const needed = Math.max(0, task.numberOfTrees - task.registeredCount);
      const take = Math.min(surplus, needed);
      if (take > 0) {
        bonusByIndex.set(idx, take);
        surplus -= take;
      }
    }
  });

  return rawTasks.map((task, idx) => {
    const bonus = bonusByIndex.get(idx) ?? 0;
    if (bonus <= 0) return task;

    const effectiveRegistered = task.registeredCount + bonus;
    const derivedProgress =
      task.numberOfTrees > 0
        ? Math.min(100, Math.round((effectiveRegistered / task.numberOfTrees) * 100))
        : task.progressPercent;
    const nextProgress = Math.max(task.progressPercent, derivedProgress);
    const isCompleted =
      task.status === "Completed" ||
      nextProgress >= 100 ||
      (task.numberOfTrees > 0 && effectiveRegistered >= task.numberOfTrees);

    return {
      ...task,
      registeredCount: effectiveRegistered,
      progressPercent: isCompleted ? 100 : nextProgress,
      status: isCompleted ? "Completed" : task.status,
    };
  });
}

function TasksPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [typeFilter, setTypeFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, typeFilter, itemsPerPage]);

  const [loading, setLoading] = useState(true);
  const [rawFetchedTasks, setRawFetchedTasks] = useState<TacticalTask[]>([]);
  const [unfilteredRawTasks, setUnfilteredRawTasks] = useState<TacticalTask[]>([]);
  const [areaTreeCounts, setAreaTreeCounts] = useState<Map<string, number>>(() => new Map());
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [taskStats, setTaskStats] = useState<any>({
    activeMissions: 0,
    totalAllocatedTags: 0,
    totalAssignedTasks: 0,
    completedMissions: 0
  });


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

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append("search", searchQuery);
      if (typeFilter !== "All") params.append("tagType", typeFilter);

      const queryStr = params.toString();
      const tasksUrl = queryStr
        ? `${API_BASE_URL}/api/admin/tasks?${queryStr}`
        : `${API_BASE_URL}/api/admin/tasks`;

      const [tasksRes, statsRes] = await Promise.all([
        fetch(tasksUrl, {
          method: "GET",
          headers: { "Authorization": `Bearer ${getAuthToken()}`, "Content-Type": "application/json" },
        }).catch(() => null),
        fetch(`${API_BASE_URL}/api/admin/tasks/stats`, {
          method: "GET",
          headers: { "Authorization": `Bearer ${getAuthToken()}`, "Content-Type": "application/json" },
        }).catch(() => null)
      ]);

      if (statsRes?.ok) {
        const statsData = await statsRes.json();
        setTaskStats({
          activeMissions: statsData.activeMissions || 0,
          totalAllocatedTags: statsData.totalAllocatedTags || 0,
          totalAssignedTasks: statsData.totalAssignedTasks || 0,
          completedMissions: statsData.completedMissions || 0
        });
      }

      if (tasksRes?.ok) {
        const data = await tasksRes.json();
        const rawList = data?.tasks || data?.data || (Array.isArray(data) ? data : []);
        const mapped: TacticalTask[] = rawList.map((t: any, idx: number) => {
          const registeredCount =
            typeof t._count?.treeRecords === "number"
              ? t._count.treeRecords
              : Array.isArray(t.treeRecords)
                ? t.treeRecords.length
                : 0;
          const targetTrees = Number(t.targetCount ?? t.numberOfTrees ?? t.totalTrees ?? registeredCount ?? 0);
          const targetTags = Number(t.numberOfTags ?? t.tagQuota ?? t.tagCount ?? targetTrees);
          const rawProgress =
            t.progressPercent !== undefined
              ? Number(t.progressPercent)
              : t.progress !== undefined
                ? Number(t.progress)
                : String(t.status || "").toUpperCase() === "COMPLETED"
                  ? 100
                  : targetTrees > 0 && registeredCount > 0
                    ? Math.min(100, Math.round((registeredCount / targetTrees) * 100))
                    : 0;
          const computedProgress = Number.isFinite(rawProgress)
            ? Math.max(0, Math.min(100, rawProgress))
            : 0;

          const rawStatus = String(t.status || "").toUpperCase();
          const isCompleted =
            rawStatus === "COMPLETED" ||
            computedProgress >= 100 ||
            (targetTrees > 0 && registeredCount >= targetTrees);

          let status: TacticalTask["status"] = "In Progress";
          if (isCompleted) status = "Completed";
          else if (rawStatus === "PENDING") status = "Pending Calibration";
          else if (rawStatus.includes("URGENT")) status = "Urgent Survey";
          const areaLabel =
            t.area?.name ||
            t.region ||
            [t.area?.district?.name, t.area?.state?.name].filter(Boolean).join(", ") ||
            t.districtId ||
            "—";

          return {
            id: t.id || t._id || t.taskId || `TSK-${idx + 1}`,
            title: t.title || "Untitled Task",
            description: t.description || "",
            assignedOfficer: t.assignedTo?.name || t.assignedTo?.fullName || t.assignedOfficerName || t.assignedToId || "Unassigned",
            officerId: t.assignedTo?.id || t.assignedToId || "—",
            region: areaLabel,
            registeredCount,
            numberOfTrees: targetTrees,
            numberOfTags: targetTags,
            tagType: t.tagType || "UHF",
            tagBatchRange: t.tagBatchRange || "—",
            status: status,
            progressPercent: isCompleted ? 100 : computedProgress,
            assignedAt: t.createdAt || t.assignedAt || "",
            deadline: t.deadline || "—",
          };
        });
        setRawFetchedTasks(mapped);
        if (!searchQuery && typeFilter === "All") {
          setUnfilteredRawTasks(mapped);
        }
      } else {
        setRawFetchedTasks([]);
      }
    } catch (err: any) {
      console.error("GET API error:", err);
      toast.error(`API Extraction Error: ${err?.message || "Failed to reach server"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDeleteTask = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/tasks/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
      });
      const text = await res.text().catch(() => "");
      let data: any = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = null;
        }
      }
      if (!res.ok || data?.success === false) {
        const backendMsg =
          (typeof data?.error === "string" && data.error) ||
          (typeof data?.message === "string" && data.message) ||
          "";
        const msg =
          backendMsg ||
          (res.status === 404 || res.status === 405
            ? `Backend par DELETE /api/admin/tasks/:id endpoint implemented nahi hai (HTTP ${res.status}).`
            : res.status === 401
              ? "Authentication failed (HTTP 401). Please sign in again."
              : `Failed to delete task (HTTP ${res.status})`);
        throw new Error(msg);
      }
      toast.success(`Task "${deleteTarget.title}" deleted successfully`);
      setDeleteTarget(null);
      setDeleteError(null);
      await fetchTasks();
    } catch (err: any) {
      const message = err?.message || "Failed to delete task";
      setDeleteError(message);
      toast.error(message);
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchAllTreeEntries(getAuthToken())
      .then(({ entries }) => {
        if (!active) return;
        const counts = new Map<string, number>();
        entries
          .filter((e) => e.record && Object.keys(e.record).length > 0)
          .forEach(({ record, areaName, areaNames, taskTitle, identifiers }) => {
            const { lat, lng } = extractTreeCoords(record);
            const rawAreaName = record.area?.name || areaName || "";
            const { regionName } = resolveTreeLocationLabels({
              tagId: identifiers.displayId !== "UNKNOWN" ? identifiers.displayId : "",
              lat,
              lng,
              treeName: record.treeName,
              species: record.species,
              taskTitle,
              areaNames,
              regionName: rawAreaName,
            });
            const key = getCanonicalAreaGroupName(regionName || "").toLowerCase();
            if (!key) return;
            counts.set(key, (counts.get(key) ?? 0) + 1);
          });
        setAreaTreeCounts(counts);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => fetchTasks(), 400);
    return () => clearTimeout(timer);
  }, [searchQuery, typeFilter]);

  const tasks = useMemo(
    () => applyAreaTreeProgress(rawFetchedTasks, areaTreeCounts),
    [rawFetchedTasks, areaTreeCounts]
  );
  const baselineTasks = useMemo(
    () => applyAreaTreeProgress(unfilteredRawTasks, areaTreeCounts),
    [unfilteredRawTasks, areaTreeCounts]
  );
  const filteredTasks = useMemo(
    () => (statusFilter === "All" ? tasks : tasks.filter((t) => t.status === statusFilter)),
    [tasks, statusFilter]
  );

  const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
  const paginatedTasks = filteredTasks.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const statsCompleted = taskStats.completedMissions || 0;
  const derivedCompleted = baselineTasks.filter((t) => t.status === "Completed").length;
  const baselineActive = baselineTasks.filter((t) => t.status !== "Completed").length;
  const baselineAllocatedTags = baselineTasks.reduce((acc, t) => acc + (t.numberOfTags || 0), 0);
  const totalTasks = taskStats.totalAssignedTasks || baselineTasks.length || tasks.length;
  const completedTasks = Math.max(statsCompleted, derivedCompleted);
  const inProgressTasks =
    derivedCompleted > statsCompleted
      ? Math.max(0, totalTasks - completedTasks)
      : (taskStats.activeMissions || baselineActive);
  const totalAllocatedTags =
    taskStats.totalAllocatedTags ||
    baselineAllocatedTags ||
    tasks.reduce((acc, t) => acc + (t.numberOfTags || 0), 0);

  return (
    <div className="space-y-4 pb-12 animate-in fade-in duration-300">
      <PageHeader
        title="Field Operations — View Tasks"
        description="Monitor active tagging missions, check hardware quota batch allocations, and track field officer progress across Uttarakhand forest divisions."
        action={
          <Button
            asChild
            className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-800 text-white font-extrabold tracking-wide shadow-md shadow-emerald-600/20 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] px-4 py-2 rounded-xl gap-2 text-xs border border-emerald-400/30 h-9"
          >
            <Link to="/users" search={{ mode: "assign_task" } as any}>
              <Plus className="h-4 w-4 text-white" />
              <span>Assign New Field Task</span>
            </Link>
          </Button>
        }
      />

      {/* Pro-Level KPI Telemetry Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="glass-card relative overflow-hidden rounded-xl border-l-3 border-l-emerald-500 shadow-xs hover:shadow-md transition-all duration-300 group">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-20 w-20 rounded-full bg-emerald-500/5 blur-2xl group-hover:bg-emerald-500/10 transition-colors" />
          <CardContent className="p-3.5 flex items-center justify-between relative z-10">
            <div>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Active Missions
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold font-display tracking-tight text-foreground">{inProgressTasks}</span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                  Field Deployed
                </span>
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-inner group-hover:scale-110 transition-transform duration-300">
              <Activity className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card relative overflow-hidden rounded-xl border-l-3 border-l-indigo-500 shadow-xs hover:shadow-md transition-all duration-300 group">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-20 w-20 rounded-full bg-indigo-500/5 blur-2xl group-hover:bg-indigo-500/10 transition-colors" />
          <CardContent className="p-3.5 flex items-center justify-between relative z-10">
            <div>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                Total Allocated Tags
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold font-display tracking-tight text-foreground">{totalAllocatedTags}</span>
                <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/20">
                  Transponders
                </span>
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500/20 to-indigo-500/5 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shadow-inner group-hover:scale-110 transition-transform duration-300">
              <Tag className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card relative overflow-hidden rounded-xl border-l-3 border-l-amber-500 shadow-xs hover:shadow-md transition-all duration-300 group">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-20 w-20 rounded-full bg-amber-500/5 blur-2xl group-hover:bg-amber-500/10 transition-colors" />
          <CardContent className="p-3.5 flex items-center justify-between relative z-10">
            <div>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Total Assigned Tasks
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold font-display tracking-tight text-foreground">{totalTasks}</span>
                <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                  All Divisions
                </span>
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-500/5 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-inner group-hover:scale-110 transition-transform duration-300">
              <ClipboardList className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card relative overflow-hidden rounded-xl border-l-3 border-l-teal-500 shadow-xs hover:shadow-md transition-all duration-300 group">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-20 w-20 rounded-full bg-teal-500/5 blur-2xl group-hover:bg-teal-500/10 transition-colors" />
          <CardContent className="p-3.5 flex items-center justify-between relative z-10">
            <div>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                Completed Missions
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold font-display tracking-tight text-foreground">{completedTasks}</span>
                <span className="text-[10px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-500/10 px-1.5 py-0.5 rounded border border-teal-500/20">
                  Audited & Locked
                </span>
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-500/20 to-teal-500/5 border border-teal-500/30 flex items-center justify-center text-teal-600 dark:text-teal-400 shadow-inner group-hover:scale-110 transition-transform duration-300">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <Card className="glass-card p-2.5 rounded-xl shadow-2xs border border-border/80">
        <div className="flex flex-col sm:flex-row gap-2.5 items-center justify-between">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search mission title, officer name, or division..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8.5 h-9 rounded-lg bg-background/90 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 text-xs font-medium shadow-inner"
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-44 h-9 rounded-lg bg-background/90 border-border/80 font-semibold text-xs">
                <SelectValue placeholder="Filter Status" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-xl text-xs">
                <SelectItem value="All">All Task Statuses</SelectItem>
                <SelectItem value="In Progress">In Progress</SelectItem>
                <SelectItem value="Urgent Survey">Urgent Survey</SelectItem>
                <SelectItem value="Pending Calibration">Pending Calibration</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
              </SelectContent>
            </Select>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full sm:w-40 h-9 rounded-lg bg-background/90 border-border/80 font-semibold text-xs">
                <SelectValue placeholder="Filter Tag Type" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-border/80 bg-card/95 backdrop-blur-xl text-xs">
                <SelectItem value="All">All Tag Types</SelectItem>
                <SelectItem value="UHF">UHF Long-Range</SelectItem>
                <SelectItem value="RFID">Passive RFID</SelectItem>
                <SelectItem value="QR">Engraved QR</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("All");
                setTypeFilter("All");
                toast.info("Filters reset to default");
              }}
              title="Reset Filters"
              className="h-9 w-9 rounded-lg shrink-0 border-border/80 hover:bg-emerald-500/10 hover:border-emerald-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Tasks Table */}
      <Card className="glass-card shadow-md rounded-xl overflow-hidden border border-border/80">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-gradient-to-r from-muted/80 via-muted/50 to-transparent border-b border-border/70">
              <TableRow className="hover:bg-transparent">
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 pl-5 pr-4 whitespace-nowrap min-w-[230px]">Mission Title</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 px-4 whitespace-nowrap min-w-[160px]">Assigned Officer</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 px-4 whitespace-nowrap min-w-[210px]">Division & Target Quota</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 px-4 whitespace-nowrap min-w-[175px]">Completion Progress</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 px-4 whitespace-nowrap min-w-[125px]">Status</TableHead>
                <TableHead className="text-right font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 pl-4 pr-5 whitespace-nowrap w-[195px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/40">
              {filteredTasks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-16 text-muted-foreground font-medium">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="h-12 w-12 rounded-2xl bg-muted/60 flex items-center justify-center text-muted-foreground/60">
                        <ClipboardList className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-semibold">No field tasks matched your criteria</p>
                      <p className="text-xs text-muted-foreground/80">Try modifying your search or filter selections above.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedTasks.map((t) => (
                  <TableRow key={t.id} className="hover:bg-emerald-500/5 transition-all duration-200 group">
                    <TableCell className="pl-5 pr-4 py-3.5 align-middle max-w-[280px]">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                          <ClipboardList className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate" title={t.title}>
                            {t.title}
                          </div>
                          <p className="text-[11px] text-muted-foreground/90 leading-snug mt-0.5 line-clamp-1" title={t.description}>
                            {t.description}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="px-4 py-3.5 align-middle whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-bold text-[10px] flex items-center justify-center shadow-2xs shrink-0">
                          {(t.assignedOfficer || "U")[0]?.toUpperCase()}
                        </div>
                        <div className="text-xs font-bold text-foreground truncate max-w-[140px]" title={t.assignedOfficer}>
                          {t.assignedOfficer}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="px-4 py-3.5 align-middle min-w-[210px]">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                          <MapPin className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                          <span className="truncate max-w-[190px]" title={t.region}>{t.region}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className="whitespace-nowrap shrink-0 text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 border-emerald-500/25 gap-1 px-2 py-0.5 h-5 rounded-md"
                          >
                            <Trees className="h-3 w-3 shrink-0" />
                            <span>{t.numberOfTrees} Trees</span>
                          </Badge>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="px-4 py-3.5 align-middle min-w-[175px]">
                      <div className="space-y-1.5 max-w-[165px]">
                        <div className="flex items-center justify-between text-[10px] font-bold">
                          <span className="text-muted-foreground">Progress</span>
                          <span className={t.progressPercent === 100 ? "text-teal-600 dark:text-teal-400 font-mono" : "text-foreground font-mono"}>
                            {t.progressPercent}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-muted/80 rounded-full overflow-hidden border border-border/40 shadow-inner">
                          <div
                            className={`h-full rounded-full transition-all duration-500 relative overflow-hidden ${t.progressPercent === 100
                                ? "bg-gradient-to-r from-teal-500 to-teal-400"
                                : t.progressPercent > 60
                                  ? "bg-gradient-to-r from-emerald-500 to-emerald-400"
                                  : t.progressPercent > 30
                                    ? "bg-gradient-to-r from-amber-500 to-amber-400"
                                    : "bg-gradient-to-r from-indigo-500 to-indigo-400"
                              }`}
                            style={{ width: `${t.progressPercent}%` }}
                          >
                            <div className="absolute inset-0 bg-white/20 w-full animate-[shimmer_2s_infinite] -skew-x-12 translate-x-[-100%]" />
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="px-4 py-3.5 align-middle whitespace-nowrap">
                      <Badge
                        variant="outline"
                        className={`whitespace-nowrap text-[10px] font-bold px-2.5 py-0.5 ${t.status === "Completed"
                          ? "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30"
                          : t.status === "Urgent Survey"
                            ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30 animate-pulse"
                            : t.status === "In Progress"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                          }`}
                      >
                        {t.status}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-right pl-4 pr-5 py-3.5 align-middle whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          asChild
                          className="text-[11px] h-8 px-3 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 gap-1.5 font-semibold shadow-2xs whitespace-nowrap"
                        >
                          <Link to="/tasks/$taskId" params={{ taskId: t.id }}>
                            <span>Inspect & Update</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          title={`Delete ${t.title}`}
                          aria-label={`Delete ${t.title}`}
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget({ id: t.id, title: t.title });
                          }}
                          className="h-8 w-8 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 shadow-2xs shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
        {filteredTasks.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between px-5 py-3 border-t border-border/50 bg-muted/20 gap-3">
            <div className="flex items-center gap-3">
              <div className="text-xs text-muted-foreground font-medium">
                Showing {Math.min(filteredTasks.length, (currentPage - 1) * itemsPerPage + 1)} to {Math.min(filteredTasks.length, currentPage * itemsPerPage)} of {filteredTasks.length} entries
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

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[420px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>Confirm Delete Task</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deleteTarget?.title}</strong>?
            </DialogDescription>
          </DialogHeader>
          {deleteError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {deleteError}
            </div>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError(null);
              }}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDeleteTask} disabled={deleting}>
              {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
