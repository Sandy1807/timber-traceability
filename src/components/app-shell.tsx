import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarProvider, SidebarTrigger, SidebarInset,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard, Trees, MapPinned, PlusCircle, Tag, ClipboardCheck, Truck,
  Map, FileBarChart, Users, ScrollText, Settings, LogOut, Bell, Sun, Moon,
  Search, TreePine, ClipboardList, Database
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth, useTheme } from "@/lib/auth";
import { useEffect, useState } from "react";
import UttarakhandLogo from "@/assets/uttarakhand-logo.png";

const nav = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/tasks", icon: ClipboardList, label: "View Task" },
  { to: "/registered-trees", icon: Trees, label: "Registered Trees" },
  // { to: "/trees", icon: Trees, label: "Tree Registry" },
  // { to: "/regions", icon: MapPinned, label: "Forest Regions" },
  // { to: "/trees/register", icon: PlusCircle, label: "Tree Registration" },
  // { to: "/tags", icon: Tag, label: "Tag Management" },
  // { to: "/inspections", icon: ClipboardCheck, label: "Inspections" },
  // { to: "/movements", icon: Truck, label: "Timber Movement" },
  { to: "/map", icon: Map, label: "Forest Map" },
  { to: "/reports", icon: FileBarChart, label: "Reports" },
];
const admin = [
  { to: "/users", icon: Users, label: "Users" },
  { to: "/audit", icon: ScrollText, label: "Audit Logs" },
  { to: "/masters", icon: Database, label: "Master Data" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { session, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const nav2 = useNavigate();
  const [unread, setUnread] = useState(0);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!session && path !== "/login") nav2({ to: "/login" });
  }, [session, path, nav2]);

  useEffect(() => {
    if (!session) return;
    const fetchUnreadCount = async () => {
      try {
        const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) || "https://hirectx.com/evanya-dev";
        const getAuthToken = () => {
          try {
            const sessionToken = JSON.parse(localStorage.getItem("tts.session") || "{}")?.token;
            if (sessionToken) return sessionToken;
          } catch { }
          return localStorage.getItem("adminToken") || localStorage.getItem("token") || "";
        };

        const res = await fetch(`${API_BASE_URL}/api/admin/notifications`, {
          headers: { "Authorization": `Bearer ${getAuthToken()}` }
        });
        if (res.ok) {
          const data = await res.json();
          const notifs = Array.isArray(data) ? data : (data.notifications || data.data || []);
          setUnread(notifs.filter((n: any) => !n.read).length);
        } else {
          setUnread(0);
        }
      } catch (err) {
        console.error("Failed to fetch notification count:", err);
        setUnread(0);
      }
    };
    fetchUnreadCount();
  }, [session, path]);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" className="border-r border-border/70 shadow-sm bg-card/90 backdrop-blur-xl">
        <SidebarHeader className="overflow-hidden transition-all duration-200 p-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg bg-gradient-to-br from-emerald-500/10 via-background to-teal-500/5 border border-emerald-500/25 shadow-2xs group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1 group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:bg-transparent transition-all duration-200">
            <div className="grid shrink-0 place-items-center rounded-md bg-primary/15 p-1 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0 transition-all duration-200">
              <img
                src={UttarakhandLogo}
                alt="Uttarakhand Government Emblem"
                className="w-10 h-auto object-contain transition-all duration-200 group-data-[collapsible=icon]:!w-7 group-data-[collapsible=icon]:!h-7"
              />
            </div>
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <div className="flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Secure Govt Network
                </span>
              </div>
              <div className="truncate font-display text-sm font-extrabold tracking-tight leading-tight text-foreground mt-0.5">
                Timber Traceability
              </div>
              <div className="truncate text-[11px] font-semibold text-muted-foreground">
                Command Center Pro
              </div>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent className="px-2 py-0.5 group-data-[collapsible=icon]:px-1.5">
          <SidebarGroup className="group-data-[collapsible=icon]:p-1">
            <SidebarGroupLabel className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/80 px-2 mb-0.5 group-data-[collapsible=icon]:hidden">
              Field Operations
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="space-y-1 group-data-[collapsible=icon]:items-center">
                {nav.map((i) => {
                  const active = path === i.to || (i.to !== "/dashboard" && path.startsWith(i.to));
                  return (
                    <SidebarMenuItem key={i.to} className="group-data-[collapsible=icon]:w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={i.label}
                        className={`transition-all duration-200 rounded-lg px-2.5 py-1.5 text-xs font-medium group-data-[collapsible=icon]:!px-0 group-data-[collapsible=icon]:!mx-auto group-data-[collapsible=icon]:!justify-center ${active
                          ? "bg-gradient-to-r from-emerald-600/15 via-teal-500/10 to-transparent border-l-4 border-emerald-600 group-data-[collapsible=icon]:border-l-0 group-data-[collapsible=icon]:bg-emerald-600/20 text-emerald-900 dark:text-emerald-300 font-semibold shadow-2xs"
                          : "hover:bg-emerald-500/5 hover:text-foreground text-muted-foreground"
                          }`}
                      >
                        <Link to={i.to} className="flex items-center gap-2.5 w-full group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0">
                          <i.icon className={`h-4 w-4 shrink-0 transition-transform duration-200 ${active ? "text-emerald-600 dark:text-emerald-400 scale-110" : ""}`} />
                          <span className="truncate group-data-[collapsible=icon]:hidden">{i.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup className="mt-2 pt-2 border-t border-border/40 group-data-[collapsible=icon]:p-1">
            <SidebarGroupLabel className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/80 px-2 mb-0.5 group-data-[collapsible=icon]:hidden">
              Administration & Quotas
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="space-y-1 group-data-[collapsible=icon]:items-center">
                {admin.map((i) => {
                  const active = path.startsWith(i.to);
                  return (
                    <SidebarMenuItem key={i.to} className="group-data-[collapsible=icon]:w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={i.label}
                        className={`transition-all duration-200 rounded-lg px-2.5 py-1.5 text-xs font-medium group-data-[collapsible=icon]:!px-0 group-data-[collapsible=icon]:!mx-auto group-data-[collapsible=icon]:!justify-center ${active
                          ? "bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-transparent border-l-4 border-amber-600 group-data-[collapsible=icon]:border-l-0 group-data-[collapsible=icon]:bg-amber-500/20 text-amber-900 dark:text-amber-300 font-semibold shadow-2xs"
                          : "hover:bg-amber-500/5 hover:text-foreground text-muted-foreground"
                          }`}
                      >
                        <Link to={i.to} className="flex items-center gap-2.5 w-full group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0">
                          <i.icon className={`h-4 w-4 shrink-0 transition-transform duration-200 ${active ? "text-amber-600 dark:text-amber-400 scale-110" : ""}`} />
                          <span className="truncate group-data-[collapsible=icon]:hidden">{i.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="p-2 border-t border-border/50 group-data-[collapsible=icon]:p-1">
          <div className="group-data-[collapsible=icon]:hidden mb-1.5 px-2 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500/10 via-background to-teal-500/10 border border-emerald-500/20 shadow-inner">
            <div className="flex items-center justify-between text-[9px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
              <span className="flex items-center gap-1">
                <span className="h-1 w-1 rounded-full bg-emerald-500 animate-ping" />
                UHF Hardware
              </span>
              <Badge className="bg-emerald-600/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/30 text-[8px] px-1 py-0">
                860 MHz OK
              </Badge>
            </div>
            <p className="text-[9px] text-muted-foreground mt-0.5 truncate">
              Chainway C72 Linked
            </p>
          </div>
          <SidebarMenu className="group-data-[collapsible=icon]:items-center">
            <SidebarMenuItem className="group-data-[collapsible=icon]:w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
              <SidebarMenuButton
                onClick={() => { signOut(); nav2({ to: "/login" }); }}
                tooltip="Sign out of Command Center"
                className="rounded-lg hover:bg-destructive/10 hover:text-destructive text-muted-foreground font-medium text-xs transition-colors py-1.5 group-data-[collapsible=icon]:!px-0 group-data-[collapsible=icon]:!mx-auto group-data-[collapsible=icon]:!justify-center"
              >
                <div className="flex items-center gap-2.5 w-full group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0">
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span className="truncate group-data-[collapsible=icon]:hidden">Terminate Session</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="bg-background/95 min-w-0 max-w-full flex flex-col h-[100dvh] overflow-hidden">
        <header className="shrink-0 flex h-14 items-center justify-between gap-3 border-b border-border/80 bg-background/85 px-3 sm:px-4 backdrop-blur-2xl shadow-xs transition-all min-w-0 max-w-full z-30">
          {/* Left Controls & Tactical Search */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-xl">
            <SidebarTrigger className="h-9 w-9 rounded-xl border border-border/60 bg-card/60 hover:bg-emerald-500/15 hover:border-emerald-500/40 text-foreground transition-all duration-200 shadow-2xs shrink-0" />

            <form
              onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav2({ to: "/trees/$tagId", params: { tagId: q.trim() } }); }}
              className="relative hidden flex-1 md:block group"
            >
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search Tag ID, Officer, or EPC... (e.g. TAG-2026-00145)"
                  className="h-9.5 w-full pl-9.5 pr-14 rounded-xl bg-muted/40 dark:bg-muted/20 border border-border/70 hover:border-emerald-500/40 focus:border-emerald-500 focus:bg-background/95 text-xs font-medium text-foreground placeholder:text-muted-foreground/75 shadow-inner transition-all duration-200"
                />
                <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1 rounded-md bg-background/80 border border-border/80 px-1.5 py-0.5 text-[10px] font-mono font-bold text-muted-foreground shadow-2xs">
                  <span>⌘</span>K
                </div>
              </div>
            </form>
          </div>

          {/* Right Tactical Telemetry & Quick Action Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* System Status Indicator Pill (Tactical Telemetry) */}
            {/* <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-emerald-500/15 border border-emerald-500/35 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 shadow-2xs transition-all hover:border-emerald-500/60 shrink-0">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 shadow-xs shadow-emerald-500/50" />
              </span>
              <span className="tracking-tight">API GATEWAY: ONLINE (`200 OK`)</span>
            </div> */}

            {/* Quick Actions Container */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-card/60 border border-border/70 shadow-2xs backdrop-blur-md">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggle}
                aria-label="Toggle theme"
                className="h-8 w-8 rounded-lg hover:bg-emerald-500/15 text-foreground transition-all duration-200 shrink-0"
              >
                {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400 animate-in spin-in-90 duration-300" /> : <Moon className="h-4 w-4 text-slate-700 animate-in spin-in-90 duration-300" />}
              </Button>

              <Button variant="ghost" size="icon" asChild className="relative h-8 w-8 rounded-lg hover:bg-emerald-500/15 text-foreground transition-all duration-200 shrink-0">
                <Link to="/notifications" aria-label="Notifications">
                  <Bell className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -right-1 -top-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-gradient-to-r from-rose-600 to-red-600 px-1 text-[9px] font-extrabold text-white shadow-md animate-pulse">
                      {unread}
                    </span>
                  )}
                </Link>
              </Button>
            </div>

            {/* Premium Profile Badge Trigger */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="h-9.5 pl-1.5 pr-3 rounded-xl border border-border/80 bg-gradient-to-r from-card/90 via-card/80 to-emerald-500/5 hover:border-emerald-500/50 hover:from-emerald-500/10 hover:to-teal-500/10 transition-all duration-300 shadow-2xs gap-2.5 shrink-0 group cursor-pointer"
                >
                  <Avatar className="h-7 w-7 rounded-lg border-2 border-emerald-500/40 group-hover:border-emerald-500/80 shadow-2xs transition-all">
                    <AvatarFallback className="bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-800 text-[11px] font-extrabold text-white">
                      {session?.name?.[0] ?? "A"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden text-left sm:block">
                    <div className="text-xs font-display font-extrabold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors tracking-tight truncate max-w-[110px]">
                      {session?.name ?? "Admin"}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                      <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        {session?.role ?? "Forest Admin"}
                      </span>
                    </div>
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 rounded-2xl p-2 border-border/80 bg-card/95 backdrop-blur-2xl shadow-2xl">
                <DropdownMenuLabel className="p-3 rounded-xl bg-gradient-to-br from-emerald-500/15 via-teal-500/5 to-transparent border border-emerald-500/25 mb-1.5 shadow-inner">
                  <div className="font-normal">
                    <div className="font-display font-extrabold text-xs text-foreground flex items-center justify-between">
                      <span className="truncate pr-2">{session?.name ?? "Ankur Kandari"}</span>
                      <Badge className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[8px] font-extrabold px-1.5 py-0.5 rounded-md shadow-2xs">PRO</Badge>
                    </div>
                    <div className="text-[11px] text-muted-foreground font-mono mt-1 truncate">{session?.email ?? "admin@evanya.gov.in"}</div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="my-1 border-border/60" />
                <DropdownMenuItem asChild className="rounded-lg cursor-pointer hover:bg-emerald-500/15 font-semibold text-xs py-2 transition-colors">
                  <Link to="/settings" className="flex items-center gap-2.5">
                    <Settings className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Command Center Settings</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => { signOut(); nav2({ to: "/login" }); }}
                  className="rounded-lg cursor-pointer hover:bg-destructive/15 hover:text-destructive font-semibold text-xs py-2 mt-1 transition-colors"
                >
                  <LogOut className="h-4 w-4 mr-2 text-destructive" />
                  <span>Sign Out & Lock Terminal</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 min-w-0 max-w-full custom-scrollbar">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className=" top-0 -mt-3 sm:-mt-4 z-40 mb-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 pt-3 sm:pt-4 border-b border-border bg-background shadow-sm px-3 sm:px-4 w-full max-w-full -mx-3 sm:-mx-4 w-[calc(100%+1.5rem)] sm:w-[calc(100%+2rem)]">
      <div className="space-y-0.5 min-w-0 flex-1 px-1">
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-2xs shadow-emerald-500/50" />
          <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Enterprise Command Module
          </span>
        </div>
        <h1 className="font-display text-lg sm:text-xl lg:text-2xl font-extrabold tracking-tight text-foreground text-gradient-emerald whitespace-nowrap">
          {title}
        </h1>
        {description && <p className="text-[11px] sm:text-xs text-muted-foreground max-w-3xl leading-relaxed font-medium">{description}</p>}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2 self-start xl:self-center pt-1 xl:pt-0 max-w-full">{action}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Active: "bg-primary/15 text-primary border-primary/30",
    "Under Inspection": "bg-amber-500/15 text-amber-500 border-amber-500/30",
    Harvested: "bg-secondary/30 text-secondary-foreground border-secondary/40",
    Archived: "bg-muted text-muted-foreground border-border",
    Pending: "bg-amber-500/15 text-amber-500 border-amber-500/30",
    "In Transit": "bg-sky-500/15 text-sky-500 border-sky-500/30",
    Delivered: "bg-primary/15 text-primary border-primary/30",
    Assigned: "bg-primary/15 text-primary border-primary/30",
    Unassigned: "bg-muted text-muted-foreground border-border",
    Deactivated: "bg-destructive/15 text-destructive border-destructive/30",
    Protected: "bg-accent/30 text-accent-foreground border-accent/40",
    Restricted: "bg-destructive/15 text-destructive border-destructive/30",
  };
  return <Badge variant="outline" className={map[status] ?? ""}>{status}</Badge>;
}