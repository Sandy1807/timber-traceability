import { API_BASE_URL } from "@/lib/api-client";
import { extractTreeCoords, fetchAllTreeEntries } from "@/lib/tree-records";
import { getCanonicalAreaGroupName, resolveTreeLocationLabels } from "@/lib/tree-location";
import React, { useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Trees,
  MapPinned,
  Tag as TagIcon,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Plus,
  RefreshCw,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from "recharts";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({ meta: [{ title: "Enterprise Command Dashboard — Timber Traceability" }] }),
  component: Dashboard,
});

// Custom Tooltip for Charts
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-card/95 p-3 shadow-2xl backdrop-blur-xl text-xs">
        <div className="font-bold text-foreground border-b border-border/50 pb-1 mb-1.5 flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          {label}
        </div>
        {payload.map((item: any, i: number) => (
          <div key={i} className="flex items-center justify-between gap-4 py-0.5 font-medium">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: item.color || item.fill }} />
              {item.name}:
            </span>
            <span className="font-display font-extrabold text-foreground tabular-nums">
              {item.value.toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

function KpiCard({
  label,
  value,
  icon: Icon,
  delta,
  up,
  gradient,
  iconBg,
  subtext,
}: {
  label: string;
  value: string;
  icon: any;
  delta?: string;
  up?: boolean;
  gradient?: string;
  iconBg: string;
  subtext?: string;
}) {
  return (
    <Card className="group relative overflow-hidden rounded-2xl bg-white border border-slate-200/60 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:border-emerald-500/20">
      <div className="relative z-10 flex items-start justify-between">
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
            {label}
          </div>
          <div className="font-display text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </div>
        </div>
        <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${iconBg} transition-transform duration-300 group-hover:scale-105`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>

      {(delta || subtext) && (
        <div className="relative z-10 mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
          {delta ? (
            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md ${up ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
              {up ? <ArrowUpRight className="h-3 w-3 stroke-[2.5]" /> : <ArrowDownRight className="h-3 w-3 stroke-[2.5]" />}
              {delta}
            </span>
          ) : (
            <span />
          )}
          {subtext && (
            <span className="text-[11px] font-medium text-slate-400 truncate max-w-[160px]">
              {subtext}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}

function Dashboard() {
  const [refreshing, setRefreshing] = useState(false);
  const [apiLatencyMs, setApiLatencyMs] = useState<number | null>(null);
  const [fieldOfficersCount, setFieldOfficersCount] = useState<number | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [dashboardData, setDashboardData] = useState<{
    totalTrees: number;
    totalRegions: number;
    activeTags: number;
    pendingInspections: number;
    byRegion: any[];
    byStatus: { name: string; value: number; color: string; desc: string }[];
    trend: any[];
    liveUhfFeed: any[];
  }>({
    totalTrees: 0,
    totalRegions: 0,
    activeTags: 0,
    pendingInspections: 0,
    byRegion: [],
    byStatus: [],
    trend: [],
    liveUhfFeed: [],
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

  const fetchRealData = async () => {
    setRefreshing(true);
    const startMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      const token = getAuthToken();
      const headers = { "Authorization": `Bearer ${token}` };

      const [kpisRes, regionsRes, statusMixRes, trendsRes, uhfFeedRes, areasRes, usersRes, treeEntriesResult] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/dashboard/kpis`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/admin/dashboard/regions`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/admin/dashboard/status-mix`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/admin/dashboard/trends`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/admin/dashboard/uhf-feed`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/locations/assignment-areas`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/api/admin/users`, { headers }).catch(() => null),
        fetchAllTreeEntries(token).catch(() => null),
      ]);

      const endMs = typeof performance !== "undefined" ? performance.now() : Date.now();
      const anyOk = Boolean(
        kpisRes?.ok || regionsRes?.ok || statusMixRes?.ok || trendsRes?.ok || uhfFeedRes?.ok || areasRes?.ok || usersRes?.ok || treeEntriesResult
      );
      setApiOnline(anyOk);
      setApiLatencyMs(anyOk ? Math.max(1, Math.round(endMs - startMs)) : null);

      const [kpisData, regionsData, statusMixData, trendsData, uhfFeedData, areasData, usersData] = await Promise.all([
        kpisRes?.ok ? kpisRes.json().catch(() => null) : null,
        regionsRes?.ok ? regionsRes.json().catch(() => null) : null,
        statusMixRes?.ok ? statusMixRes.json().catch(() => null) : null,
        trendsRes?.ok ? trendsRes.json().catch(() => null) : null,
        uhfFeedRes?.ok ? uhfFeedRes.json().catch(() => null) : null,
        areasRes?.ok ? areasRes.json().catch(() => null) : null,
        usersRes?.ok ? usersRes.json().catch(() => null) : null,
      ]);

      const rawUsers = usersData?.users || usersData?.data || (Array.isArray(usersData) ? usersData : null);
      if (typeof kpisData?.fieldOfficers === "number") {
        setFieldOfficersCount(kpisData.fieldOfficers);
      } else if (typeof kpisData?.totalUsers === "number") {
        setFieldOfficersCount(kpisData.totalUsers);
      } else if (Array.isArray(rawUsers)) {
        setFieldOfficersCount(rawUsers.length);
      } else if (typeof usersData?.count === "number") {
        setFieldOfficersCount(usersData.count);
      }

      const areasList = Array.isArray(areasData) ? areasData : (Array.isArray(areasData?.data) ? areasData.data : null);
      const regionsList = Array.isArray(regionsData) ? regionsData : (Array.isArray(regionsData?.data) ? regionsData.data : null);

      const areaNameById = new Map<string, string>();
      if (areasList) {
        for (const a of areasList) {
          if (a?.id && a?.name) areaNameById.set(a.id, a.name);
        }
      }

      const validTreeEntries = treeEntriesResult
        ? treeEntriesResult.entries.filter((e) => e.record && Object.keys(e.record).length > 0)
        : null;
      const registeredTreesCount = validTreeEntries ? validTreeEntries.length : null;

      let activeRegionsCount: number | null = null;
      if (validTreeEntries) {
        const regionNames = new Set<string>();
        for (const e of validTreeEntries) {
          const coords = extractTreeCoords(e.record);
          const rawAreaName =
            e.areaName ||
            areaNameById.get(e.regionId) ||
            e.regionIds.map((id) => areaNameById.get(id)).find(Boolean) ||
            e.record?.region ||
            "";
          const { regionName } = resolveTreeLocationLabels({
            tagId: e.identifiers.displayId,
            lat: coords.lat,
            lng: coords.lng,
            treeName: e.record?.treeName,
            species: e.record?.species,
            taskTitle: e.taskTitle,
            areaNames: e.areaNames,
            regionName: rawAreaName,
          });
          const canonical = getCanonicalAreaGroupName(regionName).toLowerCase();
          if (canonical) regionNames.add(canonical);
        }
        activeRegionsCount = regionNames.size;
      }

      setDashboardData(prev => {
        const newData = { ...prev };

        if (kpisData) {
          newData.totalTrees = registeredTreesCount ?? kpisData.totalTrees ?? prev.totalTrees;
          newData.totalRegions = activeRegionsCount ?? kpisData.totalRegions ?? (areasList ? areasList.length : (regionsList ? regionsList.length : prev.totalRegions));
          newData.activeTags = kpisData.activeTags ?? prev.activeTags;
          newData.pendingInspections = kpisData.pendingInspections ?? prev.pendingInspections;
        } else {
          if (registeredTreesCount !== null) {
            newData.totalTrees = registeredTreesCount;
          }
          if (activeRegionsCount !== null) {
            newData.totalRegions = activeRegionsCount;
          } else if (areasList) {
            newData.totalRegions = areasList.length;
          } else if (regionsList) {
            newData.totalRegions = regionsList.length;
          }
        }

        if (regionsList) {
          newData.byRegion = regionsList.filter(
            (r: any) => Number(r?.trees ?? r?.count ?? r?.totalTrees ?? 0) > 0,
          );
        }

        if (statusMixData && Array.isArray(statusMixData)) {
          newData.byStatus = statusMixData.map((s: any) => ({
            name: s.status || s.name,
            value: s.count || s.value || 0,
            color: s.color || prev.byStatus.find(ps => ps.name === s.status || ps.name === s.name)?.color || "#64748b",
            desc: s.desc || s.description || ""
          }));
        } else if (statusMixData?.data && Array.isArray(statusMixData.data)) {
          newData.byStatus = statusMixData.data.map((s: any) => ({
            name: s.status || s.name,
            value: s.count || s.value || 0,
            color: s.color || prev.byStatus.find(ps => ps.name === s.status || ps.name === s.name)?.color || "#64748b",
            desc: s.desc || s.description || ""
          }));
        }

        if (trendsData && Array.isArray(trendsData)) {
          newData.trend = trendsData;
        } else if (trendsData?.data && Array.isArray(trendsData.data)) {
          newData.trend = trendsData.data;
        }

        if (uhfFeedData && Array.isArray(uhfFeedData)) {
          newData.liveUhfFeed = uhfFeedData;
        } else if (uhfFeedData?.data && Array.isArray(uhfFeedData.data)) {
          newData.liveUhfFeed = uhfFeedData.data;
        }

        return newData;
      });
    } catch (e) {
      console.error("Error fetching live dashboard data:", e);
      setApiOnline(false);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRealData();
  }, []);

  const handleRefresh = () => {
    fetchRealData();
  };

  return (
    <div className="space-y-6 pb-8">
      {/* 1. HERO COMMAND BANNER */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/60 bg-white shadow-[0_2px_20px_rgba(0,0,0,0.03)]">
        {/* Subtle top accent border */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500" />
        {/* Ambient background decoration */}
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-emerald-50/50 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center p-8">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-sm transition-colors">
                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-emerald-600 animate-pulse" /> Enterprise Command Center
              </Badge>
              <Badge className="bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-sm transition-colors flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  {apiOnline !== false && (
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${apiOnline ? "bg-teal-400" : "bg-slate-300"}`}></span>
                  )}
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${apiOnline === false ? "bg-rose-500" : apiOnline ? "bg-teal-500" : "bg-amber-400"}`}></span>
                </span>
                {apiOnline === false ? "API Gateway Offline" : apiOnline ? "API Gateway Online" : "Connecting..."}
              </Badge>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl">
              Forest & Timber Registry Live Matrix
            </h1>
            <p className="text-sm font-medium text-slate-500 sm:text-base leading-relaxed max-w-xl">
              Real-time synchronization with UHF Chainway C72 mobile readers, departmental quotas, and cryptographic audit trails across Uttarakhand.
            </p>
          </div>
          {/* 
          <div className="flex flex-nowrap items-center gap-2.5 sm:gap-3">
            <Button
              asChild
              size="sm"
              className="whitespace-nowrap shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow-[0_4px_14px_0_rgb(16,185,129,39%)] transition-all hover:-translate-y-0.5"
            >
              <Link to="/trees/register">
                <Plus className="mr-1.5 h-4 w-4" /> Register Tree
              </Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="whitespace-nowrap shrink-0 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium rounded-xl shadow-sm transition-all hover:-translate-y-0.5"
            >
              <Link to="/tags/assign">
                <TagIcon className="mr-1.5 h-4 w-4 text-emerald-600" /> Assign Quota
              </Link>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRefresh}
              className="whitespace-nowrap shrink-0 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium rounded-xl shadow-sm transition-all hover:-translate-y-0.5"
            >
              <RefreshCw className={`mr-1.5 h-4 w-4 text-slate-400 ${refreshing ? "animate-spin text-emerald-600" : ""}`} /> Refresh Feed
            </Button>
          </div> */}
        </div>

        {/* Quick Stats Ticker Footer inside Hero */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3 p-5">
            <div className="rounded-xl bg-white p-2.5 text-emerald-600 shadow-sm border border-slate-100"><Activity className="h-4 w-4" /></div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">System Latency</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">
                {apiLatencyMs !== null ? `${apiLatencyMs} ms` : "—"}
                <span className="text-slate-400 font-medium text-xs ml-1.5">API Response</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-5">
            <div className="rounded-xl bg-white p-2.5 text-blue-600 shadow-sm border border-slate-100"><UserCheck className="h-4 w-4" /></div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Field Officers</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">
                {fieldOfficersCount !== null ? fieldOfficersCount.toLocaleString() : "—"}
                <span className="text-slate-400 font-medium text-xs ml-1.5">Registered</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. PRO KPI TELEMETRY CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Trees Tracked"
          value={dashboardData.totalTrees.toLocaleString()}
          icon={Trees}
          gradient="bg-emerald-500"
          iconBg="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
        />
        <KpiCard
          label="Mapped Forest Regions"
          value={String(dashboardData.totalRegions)}
          icon={MapPinned}
          gradient="bg-blue-500"
          iconBg="bg-blue-500/15 text-blue-600 dark:text-blue-400"
        />
        <KpiCard
          label="Active UHF Tree Tags"
          value={dashboardData.activeTags.toLocaleString()}
          icon={TagIcon}
          gradient="bg-purple-500"
          iconBg="bg-purple-500/15 text-purple-600 dark:text-purple-400"
        />
        <KpiCard
          label="Pending Inspections"
          value={String(dashboardData.pendingInspections)}
          icon={AlertTriangle}
          gradient="bg-amber-500"
          iconBg="bg-amber-500/15 text-amber-600 dark:text-amber-400"
        />
      </div>

      {/* 3. CHARTS GRID */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Bar Chart: Trees by Region */}
        {/* <Card className="bg-white dark:bg-card lg:col-span-2 rounded-2xl border border-border/70 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between py-4 px-5 border-b border-border/40">
            <div>
              <CardTitle className="font-display text-base font-extrabold tracking-tight text-foreground flex items-center gap-2">
                <Trees className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
                Regional Distribution & Inspection Load
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Comparison of registered flora vs. active field verification tickets per range
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-xs font-mono border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
              Live GIS Sync
            </Badge>
          </CardHeader>
          <CardContent className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byRegion} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="barTrees" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="#047857" stopOpacity={0.7} />
                  </linearGradient>
                  <linearGradient id="barInspections" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="#d97706" stopOpacity={0.7} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="currentColor" strokeOpacity={0.06} vertical={false} />
                <XAxis dataKey="name" stroke="currentColor" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="currentColor" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="trees" name="Registered Trees" fill="url(#barTrees)" radius={[6, 6, 0, 0]} barSize={22} />
                <Bar dataKey="inspections" name="Pending Verifications" fill="url(#barInspections)" radius={[6, 6, 0, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card> */}

        {/* Donut Chart: Status Mix */}
        {/* <Card className="bg-white dark:bg-card rounded-2xl border border-border/70 shadow-sm flex flex-col justify-between">
          <CardHeader className="py-4 px-5 border-b border-border/40">
            <CardTitle className="font-display text-base font-extrabold tracking-tight text-foreground flex items-center gap-2">
              <PieChart className="h-4.5 w-4.5 text-blue-600 dark:text-blue-400" />
              Status Lifecycle Mix
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Current state of tagged timber across divisions
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between p-4">
            <div className="h-48 w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byStatus}
                    dataKey="value"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                    stroke="none"
                  >
                    {byStatus.map((s, i) => (
                      <Cell key={i} fill={s.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">Total</span>
                <span className="font-display text-xl font-black text-foreground">
                  {dashboardData.totalTrees > 1000 ? (dashboardData.totalTrees / 1000).toFixed(1) + "K" : dashboardData.totalTrees.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-border/40">
              {byStatus.map((s) => {
                const percent = dashboardData.totalTrees > 0 ? ((s.value / dashboardData.totalTrees) * 100).toFixed(1) : "0.0";
                return (
                  <div key={s.name} className="flex items-center justify-between text-xs font-semibold">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: s.color }} />
                      <span className="text-foreground">{s.name}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-muted-foreground">{s.value}</span>
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        {percent}%
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card> */}
      </div>

      {/* 4. SECOND ROW CHARTS & TELEMETRY */}
      {/* <div className="grid gap-4 lg:grid-cols-3">
        <Card className="bg-white dark:bg-card lg:col-span-2 rounded-2xl border border-border/70 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between py-4 px-5 border-b border-border/40">
            <div>
              <CardTitle className="font-display text-base font-extrabold tracking-tight text-foreground flex items-center gap-2">
                <TrendingUp className="h-4.5 w-4.5 text-teal-600 dark:text-teal-400" />
                12-Month Field Activity & Tag Deployment
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Monthly trends of RFID tag registrations vs completed forest inspection logs
              </CardDescription>
            </div>
            <Badge className="bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30 text-xs font-mono">
              FY 2025-2026
            </Badge>
          </CardHeader>
          <CardContent className="h-64 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="areaTags" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="areaInspections" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="currentColor" strokeOpacity={0.06} vertical={false} />
                <XAxis dataKey="month" stroke="currentColor" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="currentColor" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="tagsRegistered" name="Tags Registered" stroke="#0ea5e9" strokeWidth={3} fillOpacity={1} fill="url(#areaTags)" />
                <Area type="monotone" dataKey="inspections" name="Inspections Completed" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#areaInspections)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-card rounded-2xl border border-border/70 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between py-4 px-5 border-b border-border/40">
            <div>
              <CardTitle className="font-display text-base font-extrabold tracking-tight text-foreground flex items-center gap-2">
                <Radio className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400 animate-pulse" />
                Live UHF Scanner Feed
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Real-time EPC Gen2 scans from field hardware
              </CardDescription>
            </div>
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
          </CardHeader>
          <CardContent className="p-4 space-y-2.5">
            {liveUhfFeed.map((item) => (
              <div key={item.id} className="rounded-xl border border-border/50 bg-card/60 p-2.5 text-xs transition-colors hover:border-emerald-500/40 hover:bg-muted/30">
                <div className="flex items-center justify-between font-mono font-bold text-foreground">
                  <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {item.tag}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{item.time}</span>
                </div>
                <div className="mt-1 font-semibold text-foreground line-clamp-1">
                  {item.location}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Officer: <strong className="text-foreground/90">{item.officer}</strong></span>
                  <Badge variant="outline" className="text-[9px] font-mono border-border/60 px-1 py-0">
                    {item.rssi}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div> */}

      {/* 5. BOTTOM SECTION: SYSTEM AUDIT & QUICK ALERTS */}
      {/* <div className="grid gap-4 lg:grid-cols-2">
        <Card className="bg-white dark:bg-card rounded-2xl border border-border/70 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between py-4 px-5 border-b border-border/40">
            <div>
              <CardTitle className="font-display text-base font-extrabold tracking-tight text-foreground flex items-center gap-2">
                <Clock className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
                System Audit & Chain of Custody
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Recent administrative mutations & role actions
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="text-xs font-semibold text-primary">
              <Link to="/audit">View All Audit Logs →</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-4">
            <ul className="space-y-2.5">
              {audit.slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-center justify-between rounded-xl border border-border/40 bg-muted/20 p-2.5 text-xs">
                  <div className="space-y-0.5 min-w-0 pr-2">
                    <div className="font-bold text-foreground flex items-center gap-2">
                      <span>{a.user}</span>
                      <Badge variant="secondary" className="text-[9px] px-1.5 py-0 uppercase font-mono">
                        {a.action}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Module: <strong className="text-emerald-600 dark:text-emerald-400">{a.module}</strong> • ID: <span className="font-mono">{(a as any).target || "N/A"}</span>
                    </div>
                  </div>
                  <div className="text-[10px] font-mono text-muted-foreground shrink-0 text-right">
                    {format(new Date(a.at), "p")}
                    <div className="text-[9px]">{format(new Date(a.at), "MMM d")}</div>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="bg-white dark:bg-card rounded-2xl border border-border/70 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between py-4 px-5 border-b border-border/40">
            <div>
              <CardTitle className="font-display text-base font-extrabold tracking-tight text-foreground flex items-center gap-2">
                <AlertTriangle className="h-4.5 w-4.5 text-rose-600 dark:text-rose-400" />
                Operational Alerts & Notifications
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Critical priority field actions requiring departmental review
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="text-xs font-semibold text-primary">
              <Link to="/notifications">All Notifications →</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-4 space-y-2.5">
            {notifications.slice(0, 5).map((n) => (
              <Link
                key={n.id}
                to="/notifications"
                className="block rounded-xl border border-border/50 bg-card/60 p-3 hover:bg-muted/40 transition-all hover:border-rose-500/40 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-rose-600 dark:text-rose-400 uppercase tracking-wider text-[10px] font-mono flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    {n.kind}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">{format(new Date(n.at), "PP p")}</span>
                </div>
                <div className="mt-1 font-semibold text-foreground line-clamp-1">
                  {n.message}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div> */}
    </div>
  );
}