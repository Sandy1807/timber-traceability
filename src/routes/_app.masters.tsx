import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Plus, Search, MapPin, Map as MapIcon, Navigation, Loader2, Pencil, Trash2 } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import {
  type LocationState,
  type LocationDistrict,
  type LocationAssignmentArea,
  listAdminStates,
  getAdminState,
  createAdminState,
  updateAdminState,
  deleteAdminState,
  listAdminDistricts,
  getAdminDistrict,
  createAdminDistrict,
  updateAdminDistrict,
  deleteAdminDistrict,
  listAdminAssignmentAreas,
  getAdminAssignmentArea,
  createAdminAssignmentArea,
  updateAdminAssignmentArea,
  deleteAdminAssignmentArea,
  fetchDropdownStates,
  fetchDropdownDistricts,
  fetchDropdownAssignmentAreas,
  saveLocationHierarchy,
  createIdempotencyKey,
} from "@/lib/api/locations-admin";

export const Route = createFileRoute("/_app/masters")({
  head: () => ({ meta: [{ title: "Master Data Management" }] }),
  component: MastersPage,
});

const AREA_TYPES = [
  { value: "FOREST_DIVISION", label: "Forest Division" },
  { value: "FOREST_RANGE", label: "Forest Range" },
  { value: "FOREST_REGION", label: "Forest Region" },
  { value: "FOREST_BEAT", label: "Forest Beat" },
  { value: "GRAM_PANCHAYAT", label: "Gram Panchayat" },
  { value: "VAN_PANCHAYAT", label: "Van Panchayat" },
  { value: "PCB", label: "PCB" },
  { value: "PCB_REGION", label: "PCB Region" },
  { value: "PCB_ZONE", label: "PCB Zone" },
  { value: "PCB_OFFICE", label: "PCB Office" },
];

type EntityKind = "states" | "districts" | "areas";

function MastersPage() {
  const [activeTab, setActiveTab] = useState<EntityKind>("states");
  const [searchQuery, setSearchQuery] = useState("");

  const [states, setStates] = useState<LocationState[]>([]);
  const [districts, setDistricts] = useState<LocationDistrict[]>([]);
  const [areas, setAreas] = useState<LocationAssignmentArea[]>([]);
  const [loading, setLoading] = useState(false);

  // Add Location Hierarchy Dialog State
  const [isHierarchyOpen, setIsHierarchyOpen] = useState(false);
  const [isSavingHierarchy, setIsSavingHierarchy] = useState(false);
  const [stateMode, setStateMode] = useState<"create" | "select">("create");
  const [districtMode, setDistrictMode] = useState<"create" | "select">("create");

  const [dropdownStates, setDropdownStates] = useState<LocationState[]>([]);
  const [dropdownDistricts, setDropdownDistricts] = useState<LocationDistrict[]>([]);
  const [dropdownAreas, setDropdownAreas] = useState<LocationAssignmentArea[]>([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);

  const [hierarchyForm, setHierarchyForm] = useState({
    selectedStateId: "",
    stateName: "",
    stateCode: "",
    stateLgdCode: "",
    selectedDistrictId: "",
    districtName: "",
    districtCode: "",
    districtLgdCode: "",
    divisionName: "",
    divisionCode: "",
    divisionType: "FOREST_DIVISION",
    parentId: "",
  });

  // Single-Entity Create / Edit Modal State
  const [entityModalOpen, setEntityModalOpen] = useState(false);
  const [entityKind, setEntityKind] = useState<EntityKind>("states");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [savingEntity, setSavingEntity] = useState(false);
  const [modalDistricts, setModalDistricts] = useState<LocationDistrict[]>([]);
  const [modalAreas, setModalAreas] = useState<LocationAssignmentArea[]>([]);

  const [stateForm, setStateForm] = useState({ name: "", code: "", lgdCode: "", isActive: true });
  const [districtForm, setDistrictForm] = useState({ name: "", stateId: "", code: "", lgdCode: "", isActive: true });
  const [areaForm, setAreaForm] = useState({
    name: "",
    type: "FOREST_DIVISION",
    code: "",
    stateId: "",
    districtId: "",
    parentId: "",
  });

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<{ kind: EntityKind; id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const stateNameById = useMemo(() => new Map(states.map((s) => [s.id, s.name])), [states]);
  const districtNameById = useMemo(() => new Map(districts.map((d) => [d.id, d.name])), [districts]);

  const loadAllMasters = async () => {
    setLoading(true);
    try {
      const [sRes, dRes, aRes] = await Promise.allSettled([
        listAdminStates(),
        listAdminDistricts(),
        listAdminAssignmentAreas(),
      ]);

      if (sRes.status === "fulfilled") setStates(sRes.value);
      else toast.error(sRes.reason?.message || "Failed to load States");

      if (dRes.status === "fulfilled") setDistricts(dRes.value);
      else toast.error(dRes.reason?.message || "Failed to load Districts");

      if (aRes.status === "fulfilled") setAreas(aRes.value);
      else toast.error(aRes.reason?.message || "Failed to load Assignment Areas");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllMasters();
  }, []);

  // Load public dependent dropdowns when Add Location Hierarchy modal opens
  useEffect(() => {
    if (!isHierarchyOpen) return;
    let active = true;
    setLoadingDropdowns(true);
    fetchDropdownStates()
      .then((list) => {
        if (active) setDropdownStates(list);
      })
      .catch((err) => toast.error(err?.message || "Failed to load states dropdown"))
      .finally(() => {
        if (active) setLoadingDropdowns(false);
      });
    return () => {
      active = false;
    };
  }, [isHierarchyOpen]);

  // Dependent Districts dropdown for Hierarchy modal
  useEffect(() => {
    if (!isHierarchyOpen || stateMode !== "select" || !hierarchyForm.selectedStateId) {
      setDropdownDistricts([]);
      setDropdownAreas([]);
      return;
    }
    let active = true;
    fetchDropdownDistricts(hierarchyForm.selectedStateId)
      .then((list) => {
        if (active) setDropdownDistricts(list);
      })
      .catch((err) => toast.error(err?.message || "Failed to load districts dropdown"));
    return () => {
      active = false;
    };
  }, [isHierarchyOpen, stateMode, hierarchyForm.selectedStateId]);

  // Dependent Assignment Areas dropdown for Hierarchy modal (optional parent area)
  useEffect(() => {
    if (
      !isHierarchyOpen ||
      stateMode !== "select" ||
      districtMode !== "select" ||
      !hierarchyForm.selectedStateId ||
      !hierarchyForm.selectedDistrictId
    ) {
      setDropdownAreas([]);
      return;
    }
    let active = true;
    fetchDropdownAssignmentAreas(hierarchyForm.selectedStateId, hierarchyForm.selectedDistrictId)
      .then((list) => {
        if (active) setDropdownAreas(list);
      })
      .catch((err) => toast.error(err?.message || "Failed to load areas dropdown"));
    return () => {
      active = false;
    };
  }, [isHierarchyOpen, stateMode, districtMode, hierarchyForm.selectedStateId, hierarchyForm.selectedDistrictId]);

  // Dependent dropdowns inside single-entity Area modal
  useEffect(() => {
    if (!entityModalOpen || entityKind !== "areas" || !areaForm.stateId) {
      setModalDistricts([]);
      return;
    }
    let active = true;
    fetchDropdownDistricts(areaForm.stateId)
      .then((list) => {
        if (active) setModalDistricts(list);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [entityModalOpen, entityKind, areaForm.stateId]);

  useEffect(() => {
    if (!entityModalOpen || entityKind !== "areas" || !areaForm.stateId || !areaForm.districtId) {
      setModalAreas([]);
      return;
    }
    let active = true;
    fetchDropdownAssignmentAreas(areaForm.stateId, areaForm.districtId)
      .then((list) => {
        if (active) setModalAreas(list.filter((a) => a.id !== editingId));
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [entityModalOpen, entityKind, areaForm.stateId, areaForm.districtId, editingId]);

  const filteredStates = states.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.code || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.lgdCode || "").toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const filteredDistricts = districts.filter(
    (d) =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (d.code || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (stateNameById.get(d.stateId) || "").toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const filteredAreas = areas.filter(
    (a) =>
      a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (a.type || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (a.code || "").toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const resetHierarchyForm = () => {
    setStateMode("create");
    setDistrictMode("create");
    setHierarchyForm({
      selectedStateId: "",
      stateName: "",
      stateCode: "",
      stateLgdCode: "",
      selectedDistrictId: "",
      districtName: "",
      districtCode: "",
      districtLgdCode: "",
      divisionName: "",
      divisionCode: "",
      divisionType: "FOREST_DIVISION",
      parentId: "",
    });
  };

  const handleSaveHierarchy = async (e: React.FormEvent) => {
    e.preventDefault();

    if (stateMode === "select" && !hierarchyForm.selectedStateId) {
      return toast.error("Please select a State");
    }
    if (stateMode === "create" && !hierarchyForm.stateName.trim()) {
      return toast.error("State Name is required");
    }
    if (districtMode === "select" && !hierarchyForm.selectedDistrictId) {
      return toast.error("Please select a District");
    }
    if (districtMode === "create" && !hierarchyForm.districtName.trim()) {
      return toast.error("District Name is required");
    }
    if (!hierarchyForm.divisionName.trim()) {
      return toast.error("Assignment Area Name is required");
    }

    setIsSavingHierarchy(true);
    try {
      const idempotencyKey = createIdempotencyKey();
      const areaName = hierarchyForm.divisionName.trim();
      const areaCode = hierarchyForm.divisionCode.trim() || areaName.substring(0, 6).toUpperCase().replace(/\s+/g, "-");

      const payload: Parameters<typeof saveLocationHierarchy>[0] = {
        state:
          stateMode === "select"
            ? { id: hierarchyForm.selectedStateId }
            : {
              name: hierarchyForm.stateName.trim(),
              code:
                hierarchyForm.stateCode.trim() ||
                hierarchyForm.stateName.trim().substring(0, 2).toUpperCase(),
              lgdCode: hierarchyForm.stateLgdCode.trim() || "00",
            },
        district:
          stateMode === "select" && districtMode === "select"
            ? { id: hierarchyForm.selectedDistrictId }
            : {
              name: hierarchyForm.districtName.trim(),
              code:
                hierarchyForm.districtCode.trim() ||
                hierarchyForm.districtName.trim().substring(0, 3).toUpperCase(),
              lgdCode: hierarchyForm.districtLgdCode.trim() || "000",
            },
        area: {
          name: areaName,
          type: hierarchyForm.divisionType,
          code: areaCode,
          ...(hierarchyForm.parentId ? { parentId: hierarchyForm.parentId } : {}),
        },
      };

      const res = await saveLocationHierarchy(payload, idempotencyKey);
      toast.success(res?.message || "Location Hierarchy saved successfully!");
      setIsHierarchyOpen(false);
      resetHierarchyForm();
      await loadAllMasters();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Failed to save location hierarchy");
    } finally {
      setIsSavingHierarchy(false);
    }
  };

  const openCreateEntity = (kind: EntityKind) => {
    setEntityKind(kind);
    setEditingId(null);
    if (kind === "states") {
      setStateForm({ name: "", code: "", lgdCode: "", isActive: true });
    } else if (kind === "districts") {
      setDistrictForm({ name: "", stateId: states[0]?.id || "", code: "", lgdCode: "", isActive: true });
    } else {
      const defaultStateId = states[0]?.id || "";
      const defaultDistrictId = districts.find((d) => d.stateId === defaultStateId)?.id || "";
      setAreaForm({
        name: "",
        type: "FOREST_DIVISION",
        code: "",
        stateId: defaultStateId,
        districtId: defaultDistrictId,
        parentId: "",
      });
    }
    setEntityModalOpen(true);
  };

  const openEditEntity = async (kind: EntityKind, id: string) => {
    setEntityKind(kind);
    setEditingId(id);
    setEntityModalOpen(true);
    setLoadingDetail(true);
    try {
      if (kind === "states") {
        const detail = await getAdminState(id);
        setStateForm({
          name: detail.name || "",
          code: detail.code || "",
          lgdCode: detail.lgdCode || "",
          isActive: detail.isActive ?? true,
        });
      } else if (kind === "districts") {
        const detail = await getAdminDistrict(id);
        setDistrictForm({
          name: detail.name || "",
          stateId: detail.stateId || "",
          code: detail.code || "",
          lgdCode: detail.lgdCode || "",
          isActive: detail.isActive ?? true,
        });
      } else {
        const detail = await getAdminAssignmentArea(id);
        setAreaForm({
          name: detail.name || "",
          type: detail.type || "FOREST_DIVISION",
          code: detail.code || "",
          stateId: detail.stateId || "",
          districtId: detail.districtId || "",
          parentId: detail.parentId || "",
        });
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to fetch record details");
      setEntityModalOpen(false);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSaveEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEntity(true);
    try {
      if (entityKind === "states") {
        if (!stateForm.name.trim()) return toast.error("State Name is required");
        const payload = {
          name: stateForm.name.trim(),
          code: stateForm.code.trim() || stateForm.name.trim().substring(0, 2).toUpperCase(),
          lgdCode: stateForm.lgdCode.trim() || "00",
          isActive: stateForm.isActive,
        };
        if (editingId) {
          await updateAdminState(editingId, payload);
          toast.success("State updated successfully");
        } else {
          await createAdminState(payload);
          toast.success("State created successfully");
        }
      } else if (entityKind === "districts") {
        if (!districtForm.name.trim()) return toast.error("District Name is required");
        if (!districtForm.stateId) return toast.error("State is required");
        const payload = {
          name: districtForm.name.trim(),
          stateId: districtForm.stateId,
          code: districtForm.code.trim() || districtForm.name.trim().substring(0, 3).toUpperCase(),
          lgdCode: districtForm.lgdCode.trim() || "000",
          isActive: districtForm.isActive,
        };
        if (editingId) {
          await updateAdminDistrict(editingId, payload);
          toast.success("District updated successfully");
        } else {
          await createAdminDistrict(payload);
          toast.success("District created successfully");
        }
      } else {
        if (!areaForm.name.trim()) return toast.error("Assignment Area Name is required");
        if (!areaForm.stateId) return toast.error("State is required");
        if (!areaForm.districtId) return toast.error("District is required");
        const payload = {
          name: areaForm.name.trim(),
          type: areaForm.type,
          stateId: areaForm.stateId,
          districtId: areaForm.districtId,
          parentId: areaForm.parentId || null,
          code: areaForm.code.trim() || areaForm.name.trim().substring(0, 6).toUpperCase().replace(/\s+/g, "-"),
        };
        if (editingId) {
          await updateAdminAssignmentArea(editingId, payload);
          toast.success("Assignment Area updated successfully");
        } else {
          await createAdminAssignmentArea(payload);
          toast.success("Assignment Area created successfully");
        }
      }

      setEntityModalOpen(false);
      await loadAllMasters();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save record");
    } finally {
      setSavingEntity(false);
    }
  };

  const getDeleteScope = (target: { kind: EntityKind; id: string; name: string }) => {
    const collectDescendantAreas = (seedAreas: LocationAssignmentArea[]) => {
      const byId = new Map(areas.map((a) => [a.id, a]));
      const collected = new Map<string, LocationAssignmentArea>();
      const queue = [...seedAreas];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        if (collected.has(cur.id)) continue;
        collected.set(cur.id, cur);
        for (const a of areas) {
          if (a.parentId === cur.id && !collected.has(a.id)) {
            queue.push(a);
          }
        }
      }
      const depthMemo = new Map<string, number>();
      const getDepth = (id: string, visiting = new Set<string>()): number => {
        if (depthMemo.has(id)) return depthMemo.get(id)!;
        if (visiting.has(id)) return 0;
        visiting.add(id);
        const item = byId.get(id);
        const d = item?.parentId && collected.has(item.parentId) ? 1 + getDepth(item.parentId, visiting) : 0;
        depthMemo.set(id, d);
        return d;
      };
      return Array.from(collected.values()).sort((a, b) => getDepth(b.id) - getDepth(a.id));
    };

    if (target.kind === "states") {
      const childDistricts = districts.filter((d) => d.stateId === target.id);
      const childDistrictIds = new Set(childDistricts.map((d) => d.id));
      const seedAreas = areas.filter(
        (a) => a.stateId === target.id || childDistrictIds.has(a.districtId),
      );
      return {
        areasToDelete: collectDescendantAreas(seedAreas),
        districtsToDelete: childDistricts,
        stateIdToDelete: target.id,
      };
    }

    if (target.kind === "districts") {
      const seedAreas = areas.filter((a) => a.districtId === target.id);
      return {
        areasToDelete: collectDescendantAreas(seedAreas),
        districtsToDelete: districts.filter((d) => d.id === target.id),
        stateIdToDelete: null as string | null,
      };
    }

    const seed = areas.filter((a) => a.id === target.id);
    return {
      areasToDelete: collectDescendantAreas(seed.length > 0 ? seed : [{ id: target.id, name: target.name, type: "", stateId: "", districtId: "" }]),
      districtsToDelete: [] as LocationDistrict[],
      stateIdToDelete: null as string | null,
    };
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    let anyDeleted = false;
    try {
      const scope = getDeleteScope(deleteTarget);

      for (const area of scope.areasToDelete) {
        await deleteAdminAssignmentArea(area.id);
        anyDeleted = true;
      }
      for (const district of scope.districtsToDelete) {
        await deleteAdminDistrict(district.id);
        anyDeleted = true;
      }
      if (scope.stateIdToDelete) {
        await deleteAdminState(scope.stateIdToDelete);
        anyDeleted = true;
      }

      if (deleteTarget.kind === "states") {
        const extraParts = [
          scope.districtsToDelete.length > 0 ? `${scope.districtsToDelete.length} district(s)` : "",
          scope.areasToDelete.length > 0 ? `${scope.areasToDelete.length} division(s)` : "",
        ].filter(Boolean);
        toast.success(
          extraParts.length > 0
            ? `Deleted State "${deleteTarget.name}" along with ${extraParts.join(" and ")}`
            : `State "${deleteTarget.name}" deleted`,
        );
      } else if (deleteTarget.kind === "districts") {
        toast.success(
          scope.areasToDelete.length > 0
            ? `Deleted District "${deleteTarget.name}" along with ${scope.areasToDelete.length} division(s)`
            : `District "${deleteTarget.name}" deleted`,
        );
      } else {
        toast.success(`Division "${deleteTarget.name}" deleted`);
      }

      setDeleteTarget(null);
      await loadAllMasters();
    } catch (err: any) {
      if (anyDeleted) {
        await loadAllMasters().catch(() => {});
      }
      toast.error(err?.message || "Delete failed (may be referenced by active tasks or tree records)");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <PageHeader
        title="Master Data Management"
        description="Manage system-wide structural data like States, Districts, and Assignment Areas."
        action={
          <Dialog
            open={isHierarchyOpen}
            onOpenChange={(open) => {
              setIsHierarchyOpen(open);
              if (!open) resetHierarchyForm();
            }}
          >
            <DialogContent className="sm:max-w-[620px] overflow-hidden p-0 rounded-2xl flex flex-col max-h-[90vh]">
              <DialogHeader className="p-6 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 border-b border-border/40 pb-4 shrink-0">
                <DialogTitle className="text-xl font-bold flex items-center gap-2">
                  <MapIcon className="h-5 w-5 text-emerald-600" />
                  Add Location Hierarchy
                </DialogTitle>
                <DialogDescription>
                  Select existing or create a new State & District and create an Assignment Area in a single transaction.
                </DialogDescription>
              </DialogHeader>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-muted/10">
                <form id="hierarchy-form" onSubmit={handleSaveHierarchy} className="space-y-0 relative">
                  {/* Step 1: State */}
                  <div className="relative pl-10 pb-8 border-l-2 border-emerald-500/30 ml-4">
                    <span className="absolute -left-[17px] top-0 flex items-center justify-center h-8 w-8 rounded-full border-4 border-background bg-emerald-100 text-emerald-700 font-bold text-xs shadow-sm ring-1 ring-emerald-500/30">
                      1
                    </span>
                    <div className="-mt-1.5 mb-3 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-foreground tracking-tight">State Administration</h3>
                        <p className="text-[10px] font-medium text-muted-foreground">Top-level regional boundary</p>
                      </div>
                      <div className="inline-flex rounded-lg border border-border/70 bg-background p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            setStateMode("create");
                            setDistrictMode("create");
                            setHierarchyForm((p) => ({ ...p, selectedStateId: "", selectedDistrictId: "", parentId: "" }));
                          }}
                          className={`px-2.5 py-1 rounded-md transition-colors ${stateMode === "create" ? "bg-emerald-600 text-white" : "text-muted-foreground hover:text-foreground"}`}
                        >
                          Create New
                        </button>
                        <button
                          type="button"
                          onClick={() => setStateMode("select")}
                          className={`px-2.5 py-1 rounded-md transition-colors ${stateMode === "select" ? "bg-emerald-600 text-white" : "text-muted-foreground hover:text-foreground"}`}
                        >
                          Select Existing
                        </button>
                      </div>
                    </div>

                    {stateMode === "select" ? (
                      <div className="bg-background p-4 rounded-xl border border-border/50 shadow-sm space-y-2">
                        <Label className="text-xs font-semibold">
                          Select State <span className="text-rose-500">*</span>
                        </Label>
                        <Select
                          value={hierarchyForm.selectedStateId}
                          onValueChange={(val) =>
                            setHierarchyForm((p) => ({
                              ...p,
                              selectedStateId: val,
                              selectedDistrictId: "",
                              parentId: "",
                            }))
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-muted/30">
                            <SelectValue placeholder={loadingDropdowns ? "Loading states..." : "Choose an existing state"} />
                          </SelectTrigger>
                          <SelectContent>
                            {dropdownStates.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.name} ({s.code})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-background p-4 rounded-xl border border-border/50 shadow-sm">
                        <div className="space-y-1.5 sm:col-span-1">
                          <Label htmlFor="stateName" className="text-xs font-semibold">
                            State Name <span className="text-rose-500">*</span>
                          </Label>
                          <Input
                            id="stateName"
                            value={hierarchyForm.stateName}
                            onChange={(e) => setHierarchyForm({ ...hierarchyForm, stateName: e.target.value })}
                            placeholder="e.g. Uttarakhand"
                            required
                            className="h-9 text-xs bg-muted/30"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="stateCode" className="text-xs font-semibold">
                            State Code <span className="text-muted-foreground font-normal">(Optional)</span>
                          </Label>
                          <Input
                            id="stateCode"
                            value={hierarchyForm.stateCode}
                            onChange={(e) => setHierarchyForm({ ...hierarchyForm, stateCode: e.target.value })}
                            placeholder="e.g. UK"
                            className="h-9 text-xs bg-muted/30"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="stateLgdCode" className="text-xs font-semibold">
                            LGD Code <span className="text-muted-foreground font-normal">(Optional)</span>
                          </Label>
                          <Input
                            id="stateLgdCode"
                            value={hierarchyForm.stateLgdCode}
                            onChange={(e) => setHierarchyForm({ ...hierarchyForm, stateLgdCode: e.target.value })}
                            placeholder="e.g. 05"
                            className="h-9 text-xs bg-muted/30"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Step 2: District */}
                  <div className="relative pl-10 pb-8 border-l-2 border-emerald-500/30 ml-4">
                    <span className="absolute -left-[17px] top-0 flex items-center justify-center h-8 w-8 rounded-full border-4 border-background bg-teal-100 text-teal-700 font-bold text-xs shadow-sm ring-1 ring-teal-500/30">
                      2
                    </span>
                    <div className="-mt-1.5 mb-3 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-foreground tracking-tight">District Zone</h3>
                        <p className="text-[10px] font-medium text-muted-foreground">Secondary operational sector</p>
                      </div>
                      <div className="inline-flex rounded-lg border border-border/70 bg-background p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            setDistrictMode("create");
                            setHierarchyForm((p) => ({ ...p, selectedDistrictId: "", parentId: "" }));
                          }}
                          className={`px-2.5 py-1 rounded-md transition-colors ${districtMode === "create" ? "bg-emerald-600 text-white" : "text-muted-foreground hover:text-foreground"}`}
                        >
                          Create New
                        </button>
                        <button
                          type="button"
                          disabled={stateMode !== "select" || !hierarchyForm.selectedStateId}
                          onClick={() => setDistrictMode("select")}
                          className={`px-2.5 py-1 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${districtMode === "select" ? "bg-emerald-600 text-white" : "text-muted-foreground hover:text-foreground"}`}
                        >
                          Select Existing
                        </button>
                      </div>
                    </div>

                    {stateMode === "select" && districtMode === "select" ? (
                      <div className="bg-background p-4 rounded-xl border border-border/50 shadow-sm space-y-2">
                        <Label className="text-xs font-semibold">
                          Select District <span className="text-rose-500">*</span>
                        </Label>
                        <Select
                          value={hierarchyForm.selectedDistrictId}
                          onValueChange={(val) =>
                            setHierarchyForm((p) => ({ ...p, selectedDistrictId: val, parentId: "" }))
                          }
                        >
                          <SelectTrigger className="h-9 text-xs bg-muted/30">
                            <SelectValue placeholder="Choose an existing district" />
                          </SelectTrigger>
                          <SelectContent>
                            {dropdownDistricts.map((d) => (
                              <SelectItem key={d.id} value={d.id}>
                                {d.name} ({d.code})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-background p-4 rounded-xl border border-border/50 shadow-sm">
                        <div className="space-y-1.5">
                          <Label htmlFor="districtName" className="text-xs font-semibold">
                            District Name <span className="text-rose-500">*</span>
                          </Label>
                          <Input
                            id="districtName"
                            value={hierarchyForm.districtName}
                            onChange={(e) => setHierarchyForm({ ...hierarchyForm, districtName: e.target.value })}
                            placeholder="e.g. Dehradun"
                            required
                            className="h-9 text-xs bg-muted/30"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="districtCode" className="text-xs font-semibold">
                            District Code <span className="text-muted-foreground font-normal">(Optional)</span>
                          </Label>
                          <Input
                            id="districtCode"
                            value={hierarchyForm.districtCode}
                            onChange={(e) => setHierarchyForm({ ...hierarchyForm, districtCode: e.target.value })}
                            placeholder="e.g. DDN"
                            className="h-9 text-xs bg-muted/30"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="districtLgdCode" className="text-xs font-semibold">
                            LGD Code <span className="text-muted-foreground font-normal">(Optional)</span>
                          </Label>
                          <Input
                            id="districtLgdCode"
                            value={hierarchyForm.districtLgdCode}
                            onChange={(e) => setHierarchyForm({ ...hierarchyForm, districtLgdCode: e.target.value })}
                            placeholder="e.g. 001"
                            className="h-9 text-xs bg-muted/30"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Step 3: Assignment Area */}
                  <div className="relative pl-10 pb-2 ml-4 border-l-2 border-transparent">
                    <span className="absolute -left-[17px] top-0 flex items-center justify-center h-8 w-8 rounded-full border-4 border-background bg-blue-100 text-blue-700 font-bold text-xs shadow-sm ring-1 ring-blue-500/30">
                      3
                    </span>
                    <div className="-mt-1.5 mb-3">
                      <h3 className="text-sm font-extrabold text-foreground tracking-tight">Assignment Area</h3>
                      <p className="text-[10px] font-medium text-muted-foreground">Specific operational division or reserve</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-background p-4 rounded-xl border border-border/50 shadow-sm">
                      <div className="space-y-1.5">
                        <Label htmlFor="divisionName" className="text-xs font-semibold">
                          Division Name <span className="text-rose-500">*</span>
                        </Label>
                        <Input
                          id="divisionName"
                          value={hierarchyForm.divisionName}
                          onChange={(e) => setHierarchyForm({ ...hierarchyForm, divisionName: e.target.value })}
                          placeholder="e.g. Doon Valley Forest"
                          required
                          className="h-9 text-xs bg-muted/30"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="divisionCode" className="text-xs font-semibold">
                          Area Code <span className="text-muted-foreground font-normal">(Optional)</span>
                        </Label>
                        <Input
                          id="divisionCode"
                          value={hierarchyForm.divisionCode}
                          onChange={(e) => setHierarchyForm({ ...hierarchyForm, divisionCode: e.target.value })}
                          placeholder="e.g. REG-019"
                          className="h-9 text-xs bg-muted/30"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="type" className="text-xs font-semibold">Area Type</Label>
                        <Select
                          value={hierarchyForm.divisionType}
                          onValueChange={(val) => setHierarchyForm({ ...hierarchyForm, divisionType: val })}
                        >
                          <SelectTrigger className="h-9 text-xs bg-muted/30">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent>
                            {AREA_TYPES.map((t) => (
                              <SelectItem key={t.value} value={t.value}>
                                {t.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {dropdownAreas.length > 0 && (
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold">
                            Parent Area <span className="text-muted-foreground font-normal">(Optional)</span>
                          </Label>
                          <Select
                            value={hierarchyForm.parentId || "__none__"}
                            onValueChange={(val) =>
                              setHierarchyForm({ ...hierarchyForm, parentId: val === "__none__" ? "" : val })
                            }
                          >
                            <SelectTrigger className="h-9 text-xs bg-muted/30">
                              <SelectValue placeholder="None (Top-level)" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">None (Top-level)</SelectItem>
                              {dropdownAreas.map((a) => (
                                <SelectItem key={a.id} value={a.id}>
                                  {a.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  </div>
                </form>
              </div>
              <DialogFooter className="p-6 pt-4 border-t border-border/40 bg-muted/10 shrink-0">
                <Button type="button" variant="outline" onClick={() => setIsHierarchyOpen(false)} disabled={isSavingHierarchy}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="hierarchy-form"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white min-w-[140px]"
                  disabled={isSavingHierarchy}
                >
                  {isSavingHierarchy ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                    </>
                  ) : (
                    "Save Hierarchy"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <Card className="glass-card shadow-sm border-border/80 p-1">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as EntityKind)} className="w-full">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 border-b border-border/40 bg-muted/20">
            <TabsList className="grid w-full sm:w-[400px] grid-cols-3 bg-muted/50 p-1">
              <TabsTrigger value="states" className="text-xs font-semibold data-[state=active]:bg-background data-[state=active]:shadow-sm">
                States ({states.length})
              </TabsTrigger>
              <TabsTrigger value="districts" className="text-xs font-semibold data-[state=active]:bg-background data-[state=active]:shadow-sm">
                Districts ({districts.length})
              </TabsTrigger>
              <TabsTrigger value="areas" className="text-xs font-semibold data-[state=active]:bg-background data-[state=active]:shadow-sm">
                Divisions ({areas.length})
              </TabsTrigger>
            </TabsList>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder={`Search ${activeTab}...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8.5 h-9 rounded-lg bg-background/90 text-xs font-medium"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => openCreateEntity(activeTab)}
                className="h-9 text-xs font-semibold shrink-0"
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                {activeTab === "states" ? "Add State" : activeTab === "districts" ? "Add District" : "Add Area"}
              </Button>
            </div>
          </div>

          <CardContent className="p-0">
            {/* States Table */}
            <TabsContent value="states" className="m-0 border-none outline-none">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead className="font-semibold text-xs py-3 pl-4">State Name</TableHead>
                      <TableHead className="font-semibold text-xs py-3">Code</TableHead>
                      <TableHead className="font-semibold text-xs py-3">LGD Code</TableHead>
                      <TableHead className="font-semibold text-xs py-3 text-center">Status</TableHead>
                      <TableHead className="font-semibold text-xs py-3 pr-4 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8">
                          <Loader2 className="h-5 w-5 animate-spin mx-auto text-emerald-500" />
                        </TableCell>
                      </TableRow>
                    ) : filteredStates.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          No states found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredStates.map((s) => (
                        <TableRow key={s.id} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-4 font-medium text-sm">
                            <div className="flex items-center gap-2">
                              <MapIcon className="h-4 w-4 text-emerald-600/70" />
                              {s.name}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs font-mono">{s.code}</TableCell>
                          <TableCell className="text-xs font-mono">{s.lgdCode || "—"}</TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant="outline"
                              className={
                                s.isActive
                                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                  : "bg-muted text-muted-foreground"
                              }
                            >
                              {s.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="pr-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-slate-600 hover:text-emerald-700"
                                onClick={() => openEditEntity("states", s.id)}
                                aria-label={`Edit ${s.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-slate-600 hover:text-rose-600"
                                onClick={() => setDeleteTarget({ kind: "states", id: s.id, name: s.name })}
                                aria-label={`Delete ${s.name}`}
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
            </TabsContent>

            {/* Districts Table */}
            <TabsContent value="districts" className="m-0 border-none outline-none">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead className="font-semibold text-xs py-3 pl-4">District Name</TableHead>
                      <TableHead className="font-semibold text-xs py-3">Code</TableHead>
                      <TableHead className="font-semibold text-xs py-3">LGD Code</TableHead>
                      <TableHead className="font-semibold text-xs py-3">State</TableHead>
                      <TableHead className="font-semibold text-xs py-3 text-center">Status</TableHead>
                      <TableHead className="font-semibold text-xs py-3 pr-4 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8">
                          <Loader2 className="h-5 w-5 animate-spin mx-auto text-emerald-500" />
                        </TableCell>
                      </TableRow>
                    ) : filteredDistricts.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          No districts found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredDistricts.map((d) => (
                        <TableRow key={d.id} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-4 font-medium text-sm">
                            <div className="flex items-center gap-2">
                              <MapPin className="h-4 w-4 text-amber-600/70" />
                              {d.name}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs font-mono">{d.code}</TableCell>
                          <TableCell className="text-xs font-mono">{d.lgdCode || "—"}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {stateNameById.get(d.stateId) || d.stateId}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant="outline"
                              className={
                                d.isActive
                                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                  : "bg-muted text-muted-foreground"
                              }
                            >
                              {d.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="pr-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-slate-600 hover:text-emerald-700"
                                onClick={() => openEditEntity("districts", d.id)}
                                aria-label={`Edit ${d.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-slate-600 hover:text-rose-600"
                                onClick={() => setDeleteTarget({ kind: "districts", id: d.id, name: d.name })}
                                aria-label={`Delete ${d.name}`}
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
            </TabsContent>

            {/* Assignment Areas Table */}
            <TabsContent value="areas" className="m-0 border-none outline-none">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead className="font-semibold text-xs py-3 pl-4">Assignment Area Name</TableHead>
                      <TableHead className="font-semibold text-xs py-3">Code</TableHead>
                      <TableHead className="font-semibold text-xs py-3">Type</TableHead>
                      <TableHead className="font-semibold text-xs py-3">District / State</TableHead>
                      <TableHead className="font-semibold text-xs py-3 pr-4 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8">
                          <Loader2 className="h-5 w-5 animate-spin mx-auto text-emerald-500" />
                        </TableCell>
                      </TableRow>
                    ) : filteredAreas.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          No assignment areas found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredAreas.map((a) => (
                        <TableRow key={a.id} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-4 font-medium text-sm">
                            <div className="flex items-center gap-2">
                              <Navigation className="h-4 w-4 text-indigo-600/70" />
                              {a.name}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs font-mono">{a.code || "—"}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="bg-primary/5 text-[10px]">
                              {(a.type || "").replace(/_/g, " ")}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {[districtNameById.get(a.districtId) || a.districtId, stateNameById.get(a.stateId) || a.stateId]
                              .filter(Boolean)
                              .join(", ")}
                          </TableCell>
                          <TableCell className="pr-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-slate-600 hover:text-emerald-700"
                                onClick={() => openEditEntity("areas", a.id)}
                                aria-label={`Edit ${a.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-slate-600 hover:text-rose-600"
                                onClick={() => setDeleteTarget({ kind: "areas", id: a.id, name: a.name })}
                                aria-label={`Delete ${a.name}`}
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
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>

      {/* Single-Entity Create / Edit Dialog */}
      <Dialog open={entityModalOpen} onOpenChange={setEntityModalOpen}>
        <DialogContent className="sm:max-w-[480px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Edit" : "Create"}{" "}
              {entityKind === "states" ? "State" : entityKind === "districts" ? "District" : "Assignment Area"}
            </DialogTitle>
            <DialogDescription>
              {editingId ? "Update master record details." : "Add a new master record directly."}
            </DialogDescription>
          </DialogHeader>

          {loadingDetail ? (
            <div className="py-10 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
            </div>
          ) : (
            <form id="entity-form" onSubmit={handleSaveEntity} className="space-y-4">
              {entityKind === "states" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">State Name *</Label>
                    <Input
                      value={stateForm.name}
                      onChange={(e) => setStateForm({ ...stateForm, name: e.target.value })}
                      placeholder="e.g. Uttarakhand"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Code</Label>
                      <Input
                        value={stateForm.code}
                        onChange={(e) => setStateForm({ ...stateForm, code: e.target.value })}
                        placeholder="e.g. UK"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">LGD Code</Label>
                      <Input
                        value={stateForm.lgdCode}
                        onChange={(e) => setStateForm({ ...stateForm, lgdCode: e.target.value })}
                        placeholder="e.g. 05"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <Label className="text-xs font-semibold">Active Status</Label>
                    <Switch
                      checked={stateForm.isActive}
                      onCheckedChange={(v) => setStateForm({ ...stateForm, isActive: v })}
                    />
                  </div>
                </>
              )}

              {entityKind === "districts" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">State *</Label>
                    <Select
                      value={districtForm.stateId}
                      onValueChange={(val) => setDistrictForm({ ...districtForm, stateId: val })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select state" />
                      </SelectTrigger>
                      <SelectContent>
                        {states.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name} ({s.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">District Name *</Label>
                    <Input
                      value={districtForm.name}
                      onChange={(e) => setDistrictForm({ ...districtForm, name: e.target.value })}
                      placeholder="e.g. Dehradun"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Code</Label>
                      <Input
                        value={districtForm.code}
                        onChange={(e) => setDistrictForm({ ...districtForm, code: e.target.value })}
                        placeholder="e.g. DDN"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">LGD Code</Label>
                      <Input
                        value={districtForm.lgdCode}
                        onChange={(e) => setDistrictForm({ ...districtForm, lgdCode: e.target.value })}
                        placeholder="e.g. 001"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <Label className="text-xs font-semibold">Active Status</Label>
                    <Switch
                      checked={districtForm.isActive}
                      onCheckedChange={(v) => setDistrictForm({ ...districtForm, isActive: v })}
                    />
                  </div>
                </>
              )}

              {entityKind === "areas" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">State *</Label>
                      <Select
                        value={areaForm.stateId}
                        onValueChange={(val) =>
                          setAreaForm({ ...areaForm, stateId: val, districtId: "", parentId: "" })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select state" />
                        </SelectTrigger>
                        <SelectContent>
                          {states.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">District *</Label>
                      <Select
                        value={areaForm.districtId}
                        onValueChange={(val) => setAreaForm({ ...areaForm, districtId: val, parentId: "" })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select district" />
                        </SelectTrigger>
                        <SelectContent>
                          {modalDistricts.map((d) => (
                            <SelectItem key={d.id} value={d.id}>
                              {d.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Area / Division Name *</Label>
                    <Input
                      value={areaForm.name}
                      onChange={(e) => setAreaForm({ ...areaForm, name: e.target.value })}
                      placeholder="e.g. Dehradun Forest Division"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Type *</Label>
                      <Select
                        value={areaForm.type}
                        onValueChange={(val) => setAreaForm({ ...areaForm, type: val })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {AREA_TYPES.map((t) => (
                            <SelectItem key={t.value} value={t.value}>
                              {t.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Code</Label>
                      <Input
                        value={areaForm.code}
                        onChange={(e) => setAreaForm({ ...areaForm, code: e.target.value })}
                        placeholder="e.g. REG-001"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Parent Area (Optional)</Label>
                    <Select
                      value={areaForm.parentId || "__none__"}
                      onValueChange={(val) => setAreaForm({ ...areaForm, parentId: val === "__none__" ? "" : val })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="None" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {modalAreas.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
            </form>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEntityModalOpen(false)} disabled={savingEntity}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="entity-form"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={savingEntity || loadingDetail}
            >
              {savingEntity ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                </>
              ) : editingId ? (
                "Update"
              ) : (
                "Create"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-[440px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
            <DialogDescription>
              {(() => {
                if (!deleteTarget) return null;
                const scope = getDeleteScope(deleteTarget);
                if (deleteTarget.kind === "states" && (scope.districtsToDelete.length > 0 || scope.areasToDelete.length > 0)) {
                  return (
                    <>
                      Are you sure you want to delete <strong>{deleteTarget.name}</strong> along with{" "}
                      <strong>{scope.districtsToDelete.length}</strong> district(s) and{" "}
                      <strong>{scope.areasToDelete.length}</strong> division(s)?
                    </>
                  );
                }
                if (deleteTarget.kind === "districts" && scope.areasToDelete.length > 0) {
                  return (
                    <>
                      Are you sure you want to delete <strong>{deleteTarget.name}</strong> along with{" "}
                      <strong>{scope.areasToDelete.length}</strong> division(s)?
                    </>
                  );
                }
                if (deleteTarget.kind === "areas" && scope.areasToDelete.length > 1) {
                  return (
                    <>
                      Are you sure you want to delete <strong>{deleteTarget.name}</strong> along with{" "}
                      <strong>{scope.areasToDelete.length - 1}</strong> sub-area(s)?
                    </>
                  );
                }
                return (
                  <>
                    Are you sure you want to delete <strong>{deleteTarget.name}</strong>?
                  </>
                );
              })()}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDelete} disabled={deleting}>
              {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
