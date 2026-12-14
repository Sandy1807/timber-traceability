import { resolveUploadUrl } from "@/lib/upload-url";
import { spreadDuplicateCoordinates } from "@/lib/gps-display";
import { extractTreeCoords, extractTreeIdentifiers } from "@/lib/tree-records";
import { API_BASE_URL } from "@/lib/api-client";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ArrowLeft, User, MapPin, Trees, Calendar, Info, Activity, Clock } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";

export const Route = createFileRoute("/_app/tasks/$taskId")({
  head: () => ({ meta: [{ title: "Inspect Task — Timber Traceability" }] }),
  component: InspectTaskPage,
});

function InspectTaskPage() {
  const { taskId } = Route.useParams();
  const [taskData, setTaskData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  console.log(taskData, "taskData88888888")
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

  useEffect(() => {
    const fetchTask = async () => {
      setLoading(true);
      try {
        const extRes = await fetch(`${API_BASE_URL}/api/admin/tasks/${taskId}`, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${getAuthToken()}`,
            "Content-Type": "application/json",
          },
        });
        if (extRes.ok) {
          const data = await extRes.json();
          const foundTask = data?.data || data;
          if (foundTask && Object.keys(foundTask).length > 0) {
            const rawRecords = Array.isArray(foundTask.treeRecords) ? foundTask.treeRecords : [];
            const resolvedCoords = spreadDuplicateCoordinates(
              rawRecords.map((r: any, idx: number) => {
                const ids = extractTreeIdentifiers(r);
                const coords = extractTreeCoords(r);
                return {
                  key: String(ids.recordId || (ids.displayId !== "UNKNOWN" ? ids.displayId : `task-rec-${idx}`)),
                  lat: coords.lat,
                  lng: coords.lng,
                };
              }),
            );
            const enrichedRecords = rawRecords.map((r: any, idx: number) => {
              const ids = extractTreeIdentifiers(r);
              return {
                ...r,
                _displayUin: ids.displayId !== "UNKNOWN" ? ids.displayId : "Pending",
                _displayLat: resolvedCoords[idx]?.latText,
                _displayLng: resolvedCoords[idx]?.lngText,
              };
            });
            setTaskData({ ...foundTask, treeRecords: enrichedRecords });
            toast.success("Task details loaded successfully");
          } else {
            toast.error("Task not found in the response.");
          }
        } else {
          toast.error("Failed to fetch task details from API.");
        }
      } catch (err: any) {
        console.error("GET API error:", err);
        toast.error(`Error loading task: ${err?.message}`);
      } finally {
        setLoading(false);
      }
    };
    fetchTask();
  }, [taskId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin"></div>
          <p className="text-sm font-semibold text-muted-foreground animate-pulse">Loading Mission Data...</p>
        </div>
      </div>
    );
  }

  if (!taskData) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center space-y-4 max-w-sm">
          <div className="h-16 w-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <Info className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold">Mission Not Found</h2>
          <p className="text-sm text-muted-foreground">The requested field task could not be located in the current database snapshot.</p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/tasks">Back to Active Missions</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-300 pb-12">
      <PageHeader
        title={`Inspect Task: ${taskData.title}`}
        description="Detailed view of task assignment, regional territory, and synchronized field records."
        action={
          <Button asChild variant="outline" className="border-border/80 bg-card/80 hover:bg-emerald-500/10 hover:border-emerald-500/40 text-foreground font-semibold gap-1.5 px-3 py-1.5 rounded-lg shadow-2xs transition-all duration-200 h-9">
            <Link to="/tasks">
              <ArrowLeft className="h-4 w-4 text-emerald-600" />
              Back to Operations
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="glass-card shadow-sm border-emerald-500/20 md:col-span-2 relative overflow-hidden group">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-emerald-500/5 blur-3xl group-hover:bg-emerald-500/10 transition-colors" />
          <CardHeader className="pb-3 border-b border-border/40 relative z-10">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-foreground">
              <Info className="h-4 w-4 text-emerald-500" />
              Tactical Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 grid grid-cols-2 gap-4 relative z-10">
            <div>
              <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-1 tracking-wider">Mission Status</p>
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 px-2 py-0.5">
                {String(taskData.status || "").toUpperCase() === "COMPLETED" ||
                (Number(taskData.targetCount) > 0 &&
                  Array.isArray(taskData.treeRecords) &&
                  taskData.treeRecords.length >= Number(taskData.targetCount))
                  ? "COMPLETED"
                  : taskData.status}
              </Badge>
            </div>
            <div>
              <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-1 tracking-wider">Operation Type</p>
              <Badge variant="outline" className="bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30 px-2 py-0.5">
                {taskData.type}
              </Badge>
            </div>
            <div className="col-span-2">
              <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-1 tracking-wider">Mission Briefing</p>
              <p className="text-sm font-medium leading-relaxed bg-muted/30 p-2.5 rounded-lg border border-border/40">
                {taskData.description || "No tactical description provided."}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-1 tracking-wider">Target Quota</p>
              <p className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                <Trees className="h-4 w-4 text-emerald-500" />
                {taskData.targetCount} Hardware Assets
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-1 tracking-wider">Issued Timestamp</p>
              <p className="text-sm font-bold flex items-center gap-1.5 text-foreground">
                <Clock className="h-4 w-4 text-emerald-500" />
                {new Date(taskData.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card shadow-sm border-amber-500/20 relative overflow-hidden group">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-amber-500/5 blur-3xl group-hover:bg-amber-500/10 transition-colors" />
          <CardHeader className="pb-3 border-b border-border/40 relative z-10">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-foreground">
              <User className="h-4 w-4 text-amber-500" />
              Officer Assignment
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-4 relative z-10">
            {taskData.assignedTo ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-bold shadow-md">
                    {taskData.assignedTo.fullName.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{taskData.assignedTo.fullName}</p>
                    <p className="text-xs text-muted-foreground font-mono">{taskData.assignedTo.phone}</p>
                  </div>
                </div>
                <div className="pt-2 border-t border-border/40">
                  <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-1 tracking-wider">Departmental Role</p>
                  <Badge variant="outline" className="text-[10px] px-2 bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30">
                    {taskData.assignedTo.role}
                  </Badge>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-1 tracking-wider">Officer ID</p>
                  <p className="text-[10px] font-mono text-muted-foreground bg-muted/60 p-1.5 rounded truncate border border-border/40">
                    {taskData.assignedTo.id}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Pending tactical assignment.</p>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card shadow-sm border-indigo-500/20 md:col-span-3 relative overflow-hidden group">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-indigo-500/5 blur-3xl group-hover:bg-indigo-500/10 transition-colors" />
          <CardHeader className="pb-3 border-b border-border/40 relative z-10">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-foreground">
              <MapPin className="h-4 w-4 text-indigo-500" />
              Regional Operation Area
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 relative z-10">
            {taskData.area ? (
              <>
                <div className="bg-muted/30 p-3 rounded-lg border border-border/50">
                  <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-0.5 tracking-wider">Division Hub</p>
                  <p className="text-sm font-bold text-foreground">{taskData.area.name}</p>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-mono font-bold mt-1 bg-indigo-500/10 inline-block px-1.5 py-0.5 rounded border border-indigo-500/20">
                    {taskData.area.code}
                  </p>
                </div>
                <div className="bg-muted/30 p-3 rounded-lg border border-border/50">
                  <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-0.5 tracking-wider">Geographic District</p>
                  <p className="text-sm font-bold text-foreground">{taskData.area.district?.name || "N/A"}</p>
                </div>
                <div className="bg-muted/30 p-3 rounded-lg border border-border/50">
                  <p className="text-[10px] uppercase font-extrabold text-muted-foreground mb-0.5 tracking-wider">Governing State</p>
                  <p className="text-sm font-bold text-foreground">{taskData.area.state?.name || "N/A"}</p>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground col-span-3">No mapped territory established.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="glass-card shadow-md border-border/80 overflow-hidden relative">
        <CardHeader className="bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border-b border-border/40 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-extrabold flex items-center gap-2 text-foreground tracking-tight">
                <Trees className="h-4 w-4 text-emerald-500" />
                Synchronized Field Registrations
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1 font-medium">
                Showing <span className="font-bold text-foreground">{taskData._count?.treeRecords || taskData.treeRecords?.length || 0}</span> telemetry logs captured via mobile operations.
              </p>
            </div>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 pl-4">Transponder / UIN</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3">Photo</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3">Asset Classification</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3">Physical Metrics</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3">Condition</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3">GPS Telemetry</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 text-right pr-4">Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/40">
              {(!taskData.treeRecords || taskData.treeRecords.length === 0) ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="h-12 w-12 rounded-2xl bg-muted/60 flex items-center justify-center text-muted-foreground/60">
                        <Trees className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-bold text-foreground">No Field Data Received</p>
                      <p className="text-xs text-muted-foreground font-medium max-w-xs">
                        The assigned officer has not synchronized any tree registrations to the enterprise ledger yet.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                taskData.treeRecords.map((record: any) => (
                  <TableRow key={record.id} className="hover:bg-emerald-500/5 transition-all duration-200">
                    <TableCell className="pl-4 py-3">
                      <div className="text-xs font-mono font-extrabold text-foreground flex items-center gap-1.5">
                        {record._displayUin || record.aadharNumber || "Pending"}
                      </div>
                      <div className="text-[9px] text-muted-foreground mt-1 truncate max-w-[130px] font-mono bg-muted/50 px-1 py-0.5 rounded border border-border/40 inline-block" title={record.id}>
                        {record.id}
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      {(() => {
                        const allPhotos = (record.photos || []).flatMap((photo: any) => {
                          const url = resolveUploadUrl(photo, API_BASE_URL);
                          return url ? [{ url, category: photo?.category }] : [];
                        });
                        const photoUrl = allPhotos.find((photo: { category?: string }) => photo.category === "FULL_PHOTO")?.url
                          || allPhotos[0]?.url
                          || resolveUploadUrl(record.photo, API_BASE_URL);

                        if (allPhotos.length > 0) {
                          return (
                            <Dialog>
                              <DialogTrigger asChild>
                                <img src={photoUrl} alt="Tree" className="h-10 w-10 rounded-md object-cover border border-border/40 shadow-sm cursor-pointer hover:opacity-80 transition-opacity" />
                              </DialogTrigger>
                              <DialogContent className="sm:max-w-3xl p-6 bg-background border-border/40 shadow-xl overflow-y-auto max-h-[90vh]">
                                <h2 className="text-xl font-bold mb-4">Tree Photos ({allPhotos.length})</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                  {allPhotos.map((p: any, idx: number) => {
                                    return (
                                      <div key={idx} className="space-y-2 bg-muted/10 p-2 rounded-xl border border-border/30">
                                        <img src={p.url} alt={`Tree ${p.category || idx}`} className="w-full h-auto max-h-[60vh] rounded-lg object-contain" />
                                        {p.category && <p className="text-sm font-bold text-center text-muted-foreground mt-2">{p.category.replace(/_/g, ' ')}</p>}
                                      </div>
                                    );
                                  })}
                                </div>
                              </DialogContent>
                            </Dialog>
                          );
                        } else if (photoUrl) {
                          return (
                            <Dialog>
                              <DialogTrigger asChild>
                                <img src={photoUrl} alt="Tree" className="h-10 w-10 rounded-md object-cover border border-border/40 shadow-sm cursor-pointer hover:opacity-80 transition-opacity" />
                              </DialogTrigger>
                              <DialogContent className="sm:max-w-2xl p-1 bg-transparent border-none shadow-none">
                                <img src={photoUrl} alt="Tree" className="w-full h-auto max-h-[85vh] rounded-lg object-contain" />
                              </DialogContent>
                            </Dialog>
                          );
                        }
                        return <div className="h-10 w-10 rounded-md bg-muted/40 flex items-center justify-center border border-border/40 text-muted-foreground/40"><Trees className="h-4 w-4" /></div>;
                      })()}
                    </TableCell>
                    <TableCell className="py-3">
                      <div className="text-xs font-bold text-foreground">{record.treeName}</div>
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">{record.species}</div>
                    </TableCell>
                    <TableCell className="py-3">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 font-mono font-bold bg-muted/30">H: {record.height}m</Badge>
                        <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 font-mono font-bold bg-muted/30">D: {record.diameter}cm</Badge>
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[9px] font-bold shadow-none px-2 py-0 h-5 flex items-center gap-1 w-max">
                        <Activity className="h-3 w-3" />
                        {record.treeHealth}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3">
                      <div className="text-[10px] font-mono font-semibold text-muted-foreground bg-muted/40 p-1 rounded inline-block border border-border/30">
                        {record._displayLat && record._displayLng
                          ? `${record._displayLat}, ${record._displayLng}`
                          : `${record.latitude?.toFixed(5)}, ${record.longitude?.toFixed(5)}`}
                      </div>
                    </TableCell>
                    <TableCell className="py-3 text-[10px] text-muted-foreground font-medium text-right pr-4">
                      {new Date(record.createdAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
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
