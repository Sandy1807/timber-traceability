import { resolveUploadUrl } from "@/lib/upload-url";
import { spreadDuplicateCoordinates } from "@/lib/gps-display";
import { extractTreeCoords, extractTreeIdentifiers } from "@/lib/tree-records";
import { API_BASE_URL } from "@/lib/api-client";
import {
  fetchDropdownAssignmentAreas,
  fetchDropdownDistricts,
  fetchDropdownStates,
  resolveAuthorityTypeForArea,
  type LocationAssignmentArea,
  type LocationDistrict,
  type LocationState,
} from "@/lib/api/locations-admin";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { ArrowLeft, User, MapPin, Trees, Calendar, Info, Activity, Clock, Pencil, Loader2, Save } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_app/tasks/$taskId")({
  head: () => ({ meta: [{ title: "Inspect Task — Timber Traceability" }] }),
  component: InspectTaskPage,
});

interface OfficerOption {
  id: string;
  name: string;
  role: string;
}

function InspectTaskPage() {
  const { taskId } = Route.useParams();
  const [taskData, setTaskData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Edit / Update Task modal states
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editType, setEditType] = useState("INSTALLATION");
  const [editAdditionalCount, setEditAdditionalCount] = useState<string>("");
  const [editAssignedToId, setEditAssignedToId] = useState("");
  const [editStateId, setEditStateId] = useState("");
  const [editDistrictId, setEditDistrictId] = useState("");
  const [editAreaId, setEditAreaId] = useState("");

  const [officersList, setOfficersList] = useState<OfficerOption[]>([]);
  const [statesList, setStatesList] = useState<LocationState[]>([]);
  const [districtsList, setDistrictsList] = useState<LocationDistrict[]>([]);
  const [areasList, setAreasList] = useState<LocationAssignmentArea[]>([]);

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

  const fetchTask = useCallback(async () => {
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
  }, [taskId]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  useEffect(() => {
    if (!isEditOpen) return;
    fetchDropdownStates().then(setStatesList).catch(() => {});
    fetch(`${API_BASE_URL}/api/admin/users`, {
      headers: {
        Authorization: `Bearer ${getAuthToken()}`,
        "Content-Type": "application/json",
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const raw = json?.users || json?.data || (Array.isArray(json) ? json : []);
        if (Array.isArray(raw)) {
          setOfficersList(
            raw
              .filter((u: any) => typeof u?.id === "string" && u.id && String(u.role || "").toUpperCase() !== "ADMIN")
              .map((u: any) => ({
                id: u.id,
                name: u.fullName || u.name || "Unknown Officer",
                role: u.role || "USER",
              })),
          );
        }
      })
      .catch(() => {});
  }, [isEditOpen]);

  useEffect(() => {
    if (!isEditOpen || !editStateId) {
      setDistrictsList([]);
      return;
    }
    fetchDropdownDistricts(editStateId).then(setDistrictsList).catch(() => setDistrictsList([]));
  }, [isEditOpen, editStateId]);

  useEffect(() => {
    if (!isEditOpen || !editStateId || !editDistrictId) {
      setAreasList([]);
      return;
    }
    fetchDropdownAssignmentAreas(editStateId, editDistrictId)
      .then(setAreasList)
      .catch(() => setAreasList([]));
  }, [isEditOpen, editStateId, editDistrictId]);

  const openEditModal = () => {
    if (!taskData) return;
    setEditTitle(taskData.title || "");
    setEditDescription(taskData.description || "");
    setEditType(String(taskData.type || "INSTALLATION").toUpperCase());
    setEditAdditionalCount("");
    setEditAssignedToId(taskData.assignedToId || taskData.assignedTo?.id || "");
    setEditStateId(taskData.stateId || taskData.area?.stateId || taskData.area?.state?.id || "");
    setEditDistrictId(taskData.districtId || taskData.area?.districtId || taskData.area?.district?.id || "");
    setEditAreaId(taskData.assignmentAreaId || taskData.area?.id || "");
    setIsEditOpen(true);
  };

  const currentTargetCount = Number(taskData?.targetCount ?? taskData?.numberOfTrees ?? 0) || 0;
  const parsedAdditionalCount = editAdditionalCount.trim() === "" ? 0 : Number(editAdditionalCount);
  const nextTargetCount =
    Number.isFinite(parsedAdditionalCount) && parsedAdditionalCount >= 0
      ? currentTargetCount + parsedAdditionalCount
      : currentTargetCount;

  const handleUpdateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      toast.error("Please enter a task title.");
      return;
    }
    if (!Number.isFinite(parsedAdditionalCount) || parsedAdditionalCount < 0) {
      toast.error("Additional count must be 0 or greater.");
      return;
    }
    if (nextTargetCount < 1) {
      toast.error("Total target count must be at least 1.");
      return;
    }

    setIsSaving(true);
    try {
      const selectedArea = areasList.find((a) => a.id === editAreaId);
      const authorityType = resolveAuthorityTypeForArea(
        selectedArea?.type || taskData?.area?.type,
        taskData?.authorityType || "FOREST_DEPARTMENT",
      );

      const payload: Record<string, any> = {
        title: editTitle.trim(),
        description: editDescription.trim() || "No description provided",
        type: editType,
        targetCount: nextTargetCount,
      };
      if (editAssignedToId) payload.assignedToId = editAssignedToId;
      if (editStateId) payload.stateId = editStateId;
      if (editDistrictId) payload.districtId = editDistrictId;
      if (editAreaId) {
        payload.assignmentAreaId = editAreaId;
        payload.authorityType = authorityType;
      }

      const headers = {
        Authorization: `Bearer ${getAuthToken()}`,
        "Content-Type": "application/json",
      };

      let res = await fetch(`${API_BASE_URL}/api/admin/tasks/${encodeURIComponent(taskId)}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(payload),
      });

      if (res.status === 405 || res.status === 404) {
        res = await fetch(`${API_BASE_URL}/api/admin/tasks/${encodeURIComponent(taskId)}`, {
          method: "PUT",
          headers,
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        const detailMsg = Array.isArray(data?.details) && data.details.length > 0
          ? data.details.map((d: any) => d?.message).filter(Boolean).join(", ")
          : "";
        throw new Error(detailMsg || data?.error || data?.message || "Failed to update task.");
      }

      toast.success("Task updated successfully!");
      setIsEditOpen(false);
      await fetchTask();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update task.");
    } finally {
      setIsSaving(false);
    }
  };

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
          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={openEditModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5 px-3.5 py-1.5 rounded-lg shadow-xs h-9"
            >
              <Pencil className="h-3.5 w-3.5" />
              Update Task
            </Button>
            <Button asChild variant="outline" className="border-border/80 bg-card/80 hover:bg-emerald-500/10 hover:border-emerald-500/40 text-foreground font-semibold gap-1.5 px-3 py-1.5 rounded-lg shadow-2xs transition-all duration-200 h-9">
              <Link to="/tasks">
                <ArrowLeft className="h-4 w-4 text-emerald-600" />
                Back to Operations
              </Link>
            </Button>
          </div>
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

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl p-5">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold tracking-tight">Update Task Details</DialogTitle>
            <DialogDescription className="text-xs">
              Modify mission title, add more quota to existing tasks, reassign officer, or update division.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateTask} className="space-y-3.5 mt-1">
            <div className="space-y-1.5">
              <Label htmlFor="editTaskTitle" className="text-xs font-bold uppercase tracking-wider">Task Title</Label>
              <Input
                id="editTaskTitle"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Enter task title"
                required
                className="h-9 text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider">Type</Label>
                <Select value={editType} onValueChange={setEditType}>
                  <SelectTrigger className="h-9 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INSTALLATION" className="text-xs">INSTALLATION</SelectItem>
                    <SelectItem value="INSPECTION" className="text-xs">INSPECTION</SelectItem>
                    <SelectItem value="AUDIT" className="text-xs">AUDIT</SelectItem>
                    <SelectItem value="MAINTENANCE" className="text-xs">MAINTENANCE</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editAdditionalCount" className="text-xs font-bold uppercase tracking-wider flex items-center justify-between gap-2">
                  <span>Add New Tasks</span>
                  <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                    Current: {currentTargetCount}
                  </span>
                </Label>
                <Input
                  id="editAdditionalCount"
                  type="number"
                  min={0}
                  value={editAdditionalCount}
                  onChange={(e) => setEditAdditionalCount(e.target.value)}
                  placeholder="e.g. 5"
                  className="h-9 text-xs font-mono font-bold"
                />
                <p className="text-[11px] font-semibold text-emerald-700">
                  {parsedAdditionalCount > 0
                    ? `New Total: ${currentTargetCount} + ${parsedAdditionalCount} = ${nextTargetCount}`
                    : `Total: ${currentTargetCount}`}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase tracking-wider">Assigned Officer</Label>
              <Select value={editAssignedToId} onValueChange={setEditAssignedToId}>
                <SelectTrigger className="h-9 text-xs font-semibold">
                  <SelectValue placeholder="Select assigned officer" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {officersList.map((officer) => (
                    <SelectItem key={officer.id} value={officer.id} className="text-xs">
                      {officer.name} ({officer.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider">State</Label>
                <Select
                  value={editStateId}
                  onValueChange={(val) => {
                    setEditStateId(val);
                    setEditDistrictId("");
                    setEditAreaId("");
                  }}
                >
                  <SelectTrigger className="h-9 text-xs font-semibold">
                    <SelectValue placeholder="Select State" />
                  </SelectTrigger>
                  <SelectContent>
                    {statesList.map((st) => (
                      <SelectItem key={st.id} value={st.id} className="text-xs">
                        {st.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider">District</Label>
                <Select
                  value={editDistrictId}
                  onValueChange={(val) => {
                    setEditDistrictId(val);
                    setEditAreaId("");
                  }}
                  disabled={!editStateId}
                >
                  <SelectTrigger className="h-9 text-xs font-semibold">
                    <SelectValue placeholder="Select District" />
                  </SelectTrigger>
                  <SelectContent>
                    {districtsList.map((dt) => (
                      <SelectItem key={dt.id} value={dt.id} className="text-xs">
                        {dt.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider">Assignment Area</Label>
                <Select value={editAreaId} onValueChange={setEditAreaId} disabled={!editDistrictId}>
                  <SelectTrigger className="h-9 text-xs font-semibold">
                    <SelectValue placeholder="Select Area" />
                  </SelectTrigger>
                  <SelectContent>
                    {areasList.map((ar) => (
                      <SelectItem key={ar.id} value={ar.id} className="text-xs">
                        {ar.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="editTaskDesc" className="text-xs font-bold uppercase tracking-wider">Description</Label>
              <Textarea
                id="editTaskDesc"
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Task description / operational protocol"
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-3 border-t border-border/40 gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)} disabled={isSaving}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5">
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}
