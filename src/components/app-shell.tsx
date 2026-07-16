import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarProvider, SidebarTrigger, SidebarInset,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard, Trees, MapPinned, PlusCircle, Tag, ClipboardCheck, Truck,
  Map, FileBarChart, Users, ScrollText, Settings, LogOut, Bell, Sun, Moon,
  Search, TreePine,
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
import { notifications } from "@/lib/mock/data";
import { useEffect, useState } from "react";
import UttarakhandLogo from "@/assets/uttarakhand-logo.png";

const nav = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/trees", icon: Trees, label: "Tree Registry" },
  { to: "/regions", icon: MapPinned, label: "Forest Regions" },
  { to: "/trees/register", icon: PlusCircle, label: "Tree Registration" },
  { to: "/tags", icon: Tag, label: "Tag Management" },
  { to: "/inspections", icon: ClipboardCheck, label: "Inspections" },
  { to: "/movements", icon: Truck, label: "Timber Movement" },
  { to: "/map", icon: Map, label: "Forest Map" },
  { to: "/reports", icon: FileBarChart, label: "Reports" },
];
const admin = [
  { to: "/users", icon: Users, label: "Users" },
  { to: "/audit", icon: ScrollText, label: "Audit Logs" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { session, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const nav2 = useNavigate();
  const unread = notifications.filter((n) => !n.read).length;
  const [q, setQ] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!session && path !== "/login") nav2({ to: "/login" });
  }, [session, path, nav2]);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" className="border-r border-border/70 shadow-sm bg-card/90 backdrop-blur-xl">
        <SidebarHeader className="overflow-hidden transition-all duration-200 p-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg bg-gradient-to-br from-emerald-500/10 via-background to-teal-500/5 border border-emerald-500/25 shadow-2xs group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1 group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:bg-transparent transition-all duration-200">
            <div className="grid shrink-0 place-items-center rounded-md bg-primary/15 p-1 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0 transition-all duration-200">
              <img
                src={UttarakhandLogo}
                alt="Uttarakhand Government Emblem"
                className="w-10 h-auto object-contain transition-all duration-200 group-data-[collapsible=icon]:!w-6 group-data-[collapsible=icon]:!h-6"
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

        <SidebarContent className="px-2 py-0.5">
          <SidebarGroup>
            <SidebarGroupLabel className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/80 px-2 mb-0.5">
              Field Operations
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="space-y-0.5">
                {nav.map((i) => {
                  const active = path === i.to || (i.to !== "/dashboard" && path.startsWith(i.to));
                  return (
                    <SidebarMenuItem key={i.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={i.label}
                        className={`transition-all duration-200 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                          active
                            ? "bg-gradient-to-r from-emerald-600/15 via-teal-500/10 to-transparent border-l-4 border-emerald-600 text-emerald-900 dark:text-emerald-300 font-semibold shadow-2xs"
                            : "hover:bg-emerald-500/5 hover:text-foreground text-muted-foreground"
                        }`}
                      >
                        <Link to={i.to} className="flex items-center gap-2.5">
                          <i.icon className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${active ? "text-emerald-600 dark:text-emerald-400 scale-110" : ""}`} />
                          <span className="truncate">{i.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup className="mt-2 pt-2 border-t border-border/40">
            <SidebarGroupLabel className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/80 px-2 mb-0.5">
              Administration & Quotas
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="space-y-0.5">
                {admin.map((i) => {
                  const active = path.startsWith(i.to);
                  return (
                    <SidebarMenuItem key={i.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={i.label}
                        className={`transition-all duration-200 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                          active
                            ? "bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-transparent border-l-4 border-amber-600 text-amber-900 dark:text-amber-300 font-semibold shadow-2xs"
                            : "hover:bg-amber-500/5 hover:text-foreground text-muted-foreground"
                        }`}
                      >
                        <Link to={i.to} className="flex items-center gap-2.5">
                          <i.icon className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${active ? "text-amber-600 dark:text-amber-400 scale-110" : ""}`} />
                          <span className="truncate">{i.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="p-2 border-t border-border/50">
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
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={() => { signOut(); nav2({ to: "/login" }); }}
                tooltip="Sign out of Command Center"
                className="rounded-lg hover:bg-destructive/10 hover:text-destructive text-muted-foreground font-medium text-xs transition-colors py-1.5"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Terminate Session</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="bg-background/95 min-w-0 max-w-full overflow-x-hidden">
        <header className="sticky top-0 z-30 flex h-12 items-center gap-2 sm:gap-3 border-b border-border/70 bg-background/85 px-3 backdrop-blur-xl shadow-2xs sm:px-4 min-w-0 max-w-full">
          <SidebarTrigger className="h-8 w-8 rounded-lg hover:bg-emerald-500/10 text-foreground transition-colors shrink-0" />
          
          <form
            onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav2({ to: "/trees/$tagId", params: { tagId: q.trim() } }); }}
            className="relative hidden flex-1 max-w-md md:block"
          >
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search Tag ID, Officer, or EPC code... (e.g. TAG-2026-000145)"
                className="pl-8.5 pr-12 h-8 rounded-lg bg-card/80 border-border/80 focus-visible:ring-2 focus-visible:ring-emerald-500/40 font-medium text-xs shadow-inner"
              />
              <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5 rounded bg-muted px-1 py-0.5 text-[9px] font-mono font-semibold text-muted-foreground border border-border/60">
                <span>⌘</span>K
              </div>
            </div>
          </form>

          <div className="ml-auto flex items-center gap-2 shrink-0">
            {/* System Status Indicator Pill */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shadow-2xs shrink-0">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
              </span>
              <span>API Gateway: Online (`200 OK`)</span>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={toggle}
              aria-label="Toggle theme"
              className="h-8 w-8 rounded-lg hover:bg-emerald-500/10 text-foreground transition-colors shrink-0"
            >
              {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
            </Button>

            <Button variant="ghost" size="icon" asChild className="relative h-8 w-8 rounded-lg hover:bg-emerald-500/10 text-foreground transition-colors shrink-0">
              <Link to="/notifications" aria-label="Notifications">
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-gradient-to-r from-red-600 to-rose-600 px-1 text-[9px] font-bold text-white shadow-md animate-pulse">
                    {unread}
                  </span>
                )}
              </Link>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2 h-8 px-2.5 rounded-lg border-border/80 bg-card/80 hover:bg-emerald-500/10 hover:border-emerald-500/30 transition-all shadow-xs shrink-0">
                  <Avatar className="h-6 w-6 rounded-md border border-emerald-500/30 shadow-2xs">
                    <AvatarFallback className="bg-gradient-to-br from-emerald-600 to-teal-700 text-[10px] font-bold text-white">
                      {session?.name?.[0] ?? "A"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden text-left sm:block">
                    <div className="text-[11px] font-bold leading-none text-foreground">{session?.name ?? "Super Admin"}</div>
                    <div className="text-[9px] font-semibold leading-none text-emerald-600 dark:text-emerald-400 mt-0.5">{session?.role ?? "Forest Administrator"}</div>
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5 border-border/80 bg-card/95 backdrop-blur-xl shadow-xl">
                <DropdownMenuLabel className="p-2.5 rounded-lg bg-gradient-to-br from-emerald-500/10 to-transparent border border-emerald-500/20 mb-1">
                  <div className="font-normal">
                    <div className="font-bold text-xs text-foreground flex items-center justify-between">
                      <span>{session?.name ?? "Ankur Kandari"}</span>
                      <Badge className="bg-emerald-600 text-white text-[8px] px-1 py-0">PRO</Badge>
                    </div>
                    <div className="text-[11px] text-muted-foreground font-mono mt-0.5">{session?.email ?? "admin@evanya.gov.in"}</div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="my-1 border-border/60" />
                <DropdownMenuItem asChild className="rounded-md cursor-pointer hover:bg-emerald-500/10 font-medium text-xs py-1.5">
                  <Link to="/settings" className="flex items-center gap-2">
                    <Settings className="h-3.5 w-3.5 text-emerald-600" />
                    Command Center Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => { signOut(); nav2({ to: "/login" }); }}
                  className="rounded-md cursor-pointer hover:bg-destructive/10 hover:text-destructive font-medium text-xs py-1.5 mt-0.5"
                >
                  <LogOut className="h-3.5 w-3.5 mr-2" />
                  Sign Out & Lock Terminal
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="flex-1 p-3 sm:p-4 min-w-0 max-w-full overflow-x-hidden">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-2.5 border-b border-border/60 bg-gradient-to-r from-card/40 via-transparent to-transparent px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-xl w-full max-w-full">
      <div className="space-y-0.5 min-w-0 flex-1">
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