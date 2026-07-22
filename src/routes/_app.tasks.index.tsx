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

  const [loading, setLoading] = useState(true);
  const [fetchedTasks, setFetchedTasks] = useState<TacticalTask[]>([]);
  
  const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) || "https://hirectx.com/evanya";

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
      let data: any = null;
      let resOk = false;
      try {
        const extRes = await fetch(`${API_BASE_URL}/api/admin/tasks`, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${getAuthToken()}`,
            "Content-Type": "application/json",
          },
        });
        if (extRes.ok) {
          data = await extRes.json();
          resOk = true;
        } else {
           try { data = await extRes.json(); } catch {}
        }
      } catch (extErr) {}

      const rawList = data?.tasks || data?.data || (Array.isArray(data) ? data : null);
      if (resOk && (data?.success || rawList) && Array.isArray(rawList)) {
        toast.success(`Extracted ${data?.count ?? rawList.length} real tasks from ${API_BASE_URL}/api/admin/tasks`);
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
            progressPercent: t.status === "COMPLETED" ? 100 : t.status === "PENDING" ? 0 : 35,
            assignedAt: t.createdAt || t.assignedAt || new Date().toISOString(),
            deadline: t.deadline || new Date(Date.now() + 86400e3 * 5).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
          };
        });
        
        // Deduplicate tasks by id just in case
        const uniqueMapped = Array.from(new Map(mapped.map((item) => [item.id, item])).values());
        setFetchedTasks(uniqueMapped);
      } else {
        toast.warning(data?.message || data?.error || `Could not fetch tasks. Falling back to mock data.`);
      }
    } catch (err: any) {
      console.error("GET API error:", err);
      toast.error(`API Extraction Error: ${err?.message || "Failed to reach server"}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  // Combine assigned tasks from local users state with base tactical tasks
  const tasks = useMemo<TacticalTask[]>(() => {
    if (fetchedTasks.length > 0) {
      return fetchedTasks;
    }
    const userAssignedTasks: TacticalTask[] = users
      .filter((u) => u.assignedTask)
      .map((u, idx) => ({
        id: `TSK-2026-${String(101 + idx).padStart(3, "0")}`,
        title: u.assignedTask!.title || "Forest Survey & Tagging Mission",
        description: u.assignedTask!.description || "Attach UHF transponders and verify tree GPS logs in assigned sector.",
        assignedOfficer: u.name,
        officerId: u.id,
        region: u.region || "Dehradun Forest Division",
        numberOfTrees: u.assignedTask!.numberOfTrees || 25,
        numberOfTags: u.assignedTask!.numberOfTags || 50,
        tagType: u.assignedTask!.tagType || "UHF",
        tagBatchRange: u.assignedTask!.tagBatchRange || "TAG-2026-80001 to 80050",
        status: idx === 0 ? "In Progress" : "Pending Calibration",
        progressPercent: idx === 0 ? 64 : 15,
        assignedAt: u.assignedTask!.assignedAt || new Date(Date.now() - 86400e3 * (idx + 1)).toISOString(),
        deadline: new Date(Date.now() + 86400e3 * (5 - idx)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      }));

    const baseTasks: TacticalTask[] = [
      {
        id: "TSK-2026-042",
        title: "Teak Canopy Census & UHF Transponder Binding",
        description: "Mount high-gain UHF RFID tags on mature Teak assets across Rajaji Tiger Reserve border zone.",
        assignedOfficer: "Amit Rawat",
        officerId: "U-100",
        region: "Rajaji Tiger Reserve",
        numberOfTrees: 120,
        numberOfTags: 150,
        tagType: "UHF",
        tagBatchRange: "TAG-2026-10201 to TAG-2026-10350",
        status: "In Progress",
        progressPercent: 78,
        assignedAt: new Date(Date.now() - 86400e3 * 3).toISOString(),
        deadline: "22 Jul 2026",
      },
      {
        id: "TSK-2026-045",
        title: "Sal Forest Health Check & QR Tamper Verification",
        description: "Verify physical bark integrity and scan laser-engraved QR codes for annual compliance audit.",
        assignedOfficer: "Vikram Negi",
        officerId: "U-101",
        region: "Haridwar Forest Division",
        numberOfTrees: 85,
        numberOfTags: 100,
        tagType: "QR",
        tagBatchRange: "TAG-2026-22001 to TAG-2026-22100",
        status: "Urgent Survey",
        progressPercent: 32,
        assignedAt: new Date(Date.now() - 86400e3 * 2).toISOString(),
        deadline: "18 Jul 2026",
      },
      {
        id: "TSK-2026-049",
        title: "Deodar High-Altitude RFID Inventory Sweep",
        description: "Perform near-field passive HF RFID scans using C72 mobile terminal in upper Uttarkashi sector.",
        assignedOfficer: "Deepak Bisht",
        officerId: "U-102",
        region: "Uttarkashi Forest Division",
        numberOfTrees: 210,
        numberOfTags: 250,
        tagType: "RFID",
        tagBatchRange: "TAG-2026-45001 to TAG-2026-45250",
        status: "Completed",
        progressPercent: 100,
        assignedAt: new Date(Date.now() - 86400e3 * 7).toISOString(),
        deadline: "15 Jul 2026",
      },
      {
        id: "TSK-2026-053",
        title: "Boundary Pillar Geo-Tagging & RFID Linkage",
        description: "Correlate perimeter marker transponders with central timber registry database in Haldwani range.",
        assignedOfficer: "Rakesh Joshi",
        officerId: "U-103",
        region: "Haldwani Forest Division",
        numberOfTrees: 60,
        numberOfTags: 75,
        tagType: "UHF",
        tagBatchRange: "TAG-2026-61001 to TAG-2026-61075",
        status: "Pending Calibration",
        progressPercent: 10,
        assignedAt: new Date(Date.now() - 86400e3 * 1).toISOString(),
        deadline: "25 Jul 2026",
      },
      {
        id: "TSK-2026-058",
        title: "Rosewood Selective Harvest Tag Auditing",
        description: "Inspect pre-marked mature trees scheduled for government auction and verify cryptographic EPC locks.",
        assignedOfficer: "Sanjay Nautiyal",
        officerId: "U-105",
        region: "Nainital Forest Division",
        numberOfTrees: 45,
        numberOfTags: 50,
        tagType: "UHF",
        tagBatchRange: "TAG-2026-70001 to TAG-2026-70050",
        status: "In Progress",
        progressPercent: 88,
        assignedAt: new Date(Date.now() - 86400e3 * 4).toISOString(),
        deadline: "20 Jul 2026",
      },
    ];

    // Filter out duplicates if local user assigned task matches base task IDs
    return [...userAssignedTasks, ...baseTasks];
  }, [users, fetchedTasks]);

  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      t.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.assignedOfficer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.region.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.tagBatchRange.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === "All" || t.status === statusFilter;
    const matchesType = typeFilter === "All" || t.tagType === typeFilter;

    return matchesSearch && matchesStatus && matchesType;
  });

  const totalTasks = tasks.length;
  const inProgressTasks = tasks.filter((t) => t.status === "In Progress" || t.status === "Urgent Survey").length;
  const completedTasks = tasks.filter((t) => t.status === "Completed").length;
  const totalAllocatedTags = tasks.reduce((acc, t) => acc + t.numberOfTags, 0);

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
                filteredTasks.map((t) => (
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
                            className={`text-[8px] font-mono font-extrabold px-1.5 py-0 h-3.5 ${
                              t.tagType === "UHF"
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
                        <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              t.progressPercent === 100
                                ? "bg-teal-500"
                                : t.progressPercent > 60
                                  ? "bg-emerald-500"
                                  : t.progressPercent > 30
                                    ? "bg-amber-500"
                                    : "bg-indigo-500"
                            }`}
                            style={{ width: `${t.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="py-3">
                      <div className="space-y-1">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold px-2 py-0.5 ${
                            t.status === "Completed"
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
      </Card>
    </div>
  );
}
