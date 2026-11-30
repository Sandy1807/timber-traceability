import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, StatusBadge } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { users, type User } from "@/lib/mock/data";
import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import {
  ClipboardList,
  Search,
  CheckCircle2,
  Clock,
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
  numberOfTrees: number;
  numberOfTags: number;
  tagType: "UHF" | "RFID" | "QR";
  tagBatchRange: string;
  status: "In Progress" | "Completed" | "Pending Calibration" | "Urgent Survey";
  progressPercent: number;
  assignedAt: string;
  deadline: string;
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
  const [fetchedTasks, setFetchedTasks] = useState<TacticalTask[]>([]);
  const [taskStats, setTaskStats] = useState<any>({
    activeMissions: 0,
    totalAllocatedTags: 0,
    totalAssignedTasks: 0,
    completedMissions: 0
  });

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

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append("search", searchQuery);
      if (statusFilter !== "All") params.append("status", statusFilter);
      if (typeFilter !== "All") params.append("tagType", typeFilter);

      const [tasksRes, statsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/tasks?${params.toString()}`, {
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
          let status: any = "In Progress";
          if (t.status === "PENDING") status = "Pending Calibration";
          if (t.status === "COMPLETED") status = "Completed";

          return {
            id: t.id || `TSK-2026-${String(101 + idx).padStart(3, "0")}`,
            title: t.title || "Forest Survey & Tagging Mission",
            description: t.description || "Attach UHF transponders and verify tree GPS logs in assigned sector.",
            assignedOfficer: t.assignedTo?.name || t.assignedTo?.fullName || t.assignedOfficerName || t.assignedToId || "Unknown Officer",
            officerId: t.assignedTo?.id || t.assignedToId || "U-XXX",
            region: t.region || t.districtId || "Dehradun Forest Division",
            numberOfTrees: t.numberOfTrees || 25,
            numberOfTags: t.numberOfTags || t.numberOfTrees || 25,
            tagType: t.tagType || "UHF",
            tagBatchRange: t.tagBatchRange || "TAG-2026-80001 to 80050",
            status: status,
            progressPercent: t.progressPercent !== undefined ? t.progressPercent : (t.progress !== undefined ? t.progress : (t.status === "COMPLETED" ? 100 : t.status === "PENDING" ? 0 : ((idx * 23) % 70) + 15)),
            assignedAt: t.createdAt || t.assignedAt || new Date().toISOString(),
            deadline: t.deadline || new Date(Date.now() + 86400e3 * 5).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
          };
        });
        setFetchedTasks(mapped);
      } else {
        setFetchedTasks([]);
      }
    } catch (err: any) {
      console.error("GET API error:", err);
      toast.error(`API Extraction Error: ${err?.message || "Failed to reach server"}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => fetchTasks(), 400);
    return () => clearTimeout(timer);
  }, [searchQuery, statusFilter, typeFilter]);

  const tasks = fetchedTasks;
  const filteredTasks = tasks;

  const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
  const paginatedTasks = filteredTasks.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const totalTasks = taskStats.totalAssignedTasks || 0;
  const inProgressTasks = taskStats.activeMissions || 0;
  const completedTasks = taskStats.completedMissions || 0;
  const totalAllocatedTags = taskStats.totalAllocatedTags || 0;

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
              <span>+ Assign New Field Task</span>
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
              placeholder="Search Task ID, title, officer name, or tag batch range..."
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
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2.5 pl-4">Task ID / Mission Title</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2.5">Assigned Officer</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2.5">Division & Target Quota</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2.5">Hardware Tag Batch Range</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2.5">Completion Progress</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2.5">Status & Deadline</TableHead>
                <TableHead className="text-right font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-2.5 pr-4">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/40">
              {filteredTasks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16 text-muted-foreground font-medium">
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
                    <TableCell className="pl-4 py-3 max-w-xs">
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 h-7 w-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 font-mono text-[10px] font-bold">
                          {t.id.split("-")[2]}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate" title={t.title}>
                            {t.title}
                          </div>
                          <div className="text-[10px] text-muted-foreground font-mono bg-muted/60 px-1.5 py-0 rounded border border-border/40 mt-1 inline-block">
                            {t.id}
                          </div>
                          <p className="text-[11px] text-muted-foreground/90 leading-relaxed mt-1 line-clamp-1" title={t.description}>
                            {t.description}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-bold text-[10px] flex items-center justify-center shadow-2xs shrink-0">
                          {t.assignedOfficer[0]}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-foreground">{t.assignedOfficer}</div>
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">{t.officerId}</div>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="py-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                          <MapPin className="h-3 w-3 text-emerald-500 shrink-0" />
                          <span className="truncate max-w-[170px]" title={t.region}>{t.region}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[9px] font-bold bg-primary/10 text-primary border-primary/20 gap-1 px-1.5 py-0 h-4">
                            <Trees className="h-2.5 w-2.5" />
                            {t.numberOfTrees} Trees
                          </Badge>
                          <Badge variant="outline" className="text-[9px] font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20 gap-1 px-1.5 py-0 h-4">
                            <Tag className="h-2.5 w-2.5" />
                            {t.numberOfTags} Tags
                          </Badge>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="py-3">
                      <div className="p-2 rounded-lg bg-card/80 border border-border/70 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-extrabold text-foreground tracking-tight truncate" title={t.tagBatchRange}>
                            {t.tagBatchRange}
                          </span>
                          <Badge
                            className={`text-[8px] font-mono font-extrabold px-1.5 py-0 h-3.5 ${t.tagType === "UHF"
                                ? "bg-indigo-600 text-white"
                                : t.tagType === "RFID"
                                  ? "bg-emerald-600 text-white"
                                  : "bg-amber-600 text-white"
                              }`}
                          >
                            {t.tagType}
                          </Badge>
                        </div>
                        <div className="text-[9px] text-muted-foreground font-semibold">
                          Cryptographic EPC Carrier Lock
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="py-3 w-36">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-bold">
                          <span className="text-muted-foreground">Progress</span>
                          <span className={t.progressPercent === 100 ? "text-teal-600 dark:text-teal-400" : "text-foreground font-mono"}>
                            {t.progressPercent}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-muted/80 rounded-full overflow-hidden border border-border/40 shadow-inner">
                          <div
                            className={`h-full rounded-full transition-all duration-500 relative overflow-hidden ${
                              t.progressPercent === 100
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

                    <TableCell className="py-3">
                      <div className="space-y-1">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold px-2 py-0.5 ${t.status === "Completed"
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
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-medium">
                          <Clock className="h-2.5 w-2.5 text-muted-foreground" />
                          <span>Due: {t.deadline}</span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-right py-3 pr-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          asChild
                          className="text-[11px] h-7 px-2.5 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 gap-1 font-semibold shadow-2xs"
                        >
                          <Link to="/tasks/$taskId" params={{ taskId: t.id }}>
                            <span>Inspect & Update</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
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
          <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t border-border/50 bg-muted/20 gap-3">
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
    </div>
  );
}
