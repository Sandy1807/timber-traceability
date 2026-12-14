import { resolveUploadUrl } from "@/lib/upload-url";
import { spreadDuplicateCoordinates } from "@/lib/gps-display";
import { extractTreeCoords, fetchAllTreeEntries } from "@/lib/tree-records";
import { resolveTreeLocationLabels } from "@/lib/tree-location";
import { API_BASE_URL } from "@/lib/api-client";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trees, Activity, Loader2, Edit2, RotateCcw } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/registered-trees")({
  head: () => ({ meta: [{ title: "Registered Trees — Timber Traceability" }] }),
  component: RegisteredTreesPage,
});

function RegisteredTreesPage() {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<any | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [selectedState, setSelectedState] = useState<string>("all");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("all");
  const [selectedRegion, setSelectedRegion] = useState<string>("all");

  useEffect(() => {
    setCurrentPage(1);
  }, [records.length, itemsPerPage, selectedState, selectedDistrict, selectedRegion]);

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
    const fetchTreeRecords = async () => {
      setLoading(true);
      try {
        const token = getAuthToken();
        const headers = {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        };

        const [{ entries }, statesRes, districtsRes, areasRes] = await Promise.all([
          fetchAllTreeEntries(token),
          fetch(`${API_BASE_URL}/api/admin/states`, { headers }).catch(() => null),
          fetch(`${API_BASE_URL}/api/admin/districts`, { headers }).catch(() => null),
          fetch(`${API_BASE_URL}/api/locations/assignment-areas`, { headers }).catch(() => null),
        ]);

        const unwrap = async (res: Response | null) => {
          if (!res?.ok) return [];
          const json = await res.json().catch(() => null);
          return Array.isArray(json) ? json : (Array.isArray(json?.data) ? json.data : []);
        };

        let rawStates = await unwrap(statesRes);
        if (rawStates.length === 0) {
          const pubStatesRes = await fetch(`${API_BASE_URL}/api/locations/states`).catch(() => null);
          rawStates = await unwrap(pubStatesRes);
        }
        let rawDistricts = await unwrap(districtsRes);
        if (rawDistricts.length === 0 && rawStates.length > 0) {
          const perStateDistricts = await Promise.all(
            rawStates
              .filter((s: any) => s?.id)
              .map((s: any) =>
                fetch(`${API_BASE_URL}/api/locations/districts?stateId=${encodeURIComponent(s.id)}`)
                  .then((r) => unwrap(r))
                  .catch(() => []),
              ),
          );
          rawDistricts = perStateDistricts.flat();
        }
        const rawAreas = await unwrap(areasRes);

        const stateById = new Map<string, any>();
        for (const s of rawStates) {
          if (s?.id) stateById.set(s.id, s);
        }
        const districtById = new Map<string, any>();
        for (const d of rawDistricts) {
          if (d?.id) districtById.set(d.id, d);
        }
        const areaById = new Map<string, any>();
        for (const a of rawAreas) {
          if (a?.id) areaById.set(a.id, a);
        }

        const mapRecord = (entry: (typeof entries)[number]) => {
          const { record, identifiers } = entry;
          const displayId = identifiers.displayId;
          const coords = extractTreeCoords(record);
          const photoUrl = resolveUploadUrl(record.photos?.find((photo: any) => photo.category === "FULL_PHOTO"), API_BASE_URL)
            || resolveUploadUrl(record.photos?.[0], API_BASE_URL)
            || resolveUploadUrl(record.photo, API_BASE_URL);

          const areaObj =
            areaById.get(entry.regionId) ||
            entry.regionIds.map((id) => areaById.get(id)).find(Boolean);
          const resolvedDistrictId =
            entry.districtId ||
            areaObj?.districtId ||
            entry.districtIds[0] ||
            "";
          const districtObj =
            districtById.get(resolvedDistrictId) ||
            entry.districtIds.map((id) => districtById.get(id)).find(Boolean);
          const resolvedStateId =
            entry.stateId ||
            districtObj?.stateId ||
            areaObj?.stateId ||
            "";
          const stateObj = stateById.get(resolvedStateId);

          const rawStateName =
            entry.stateName ||
            areaObj?.state?.name ||
            districtObj?.state?.name ||
            stateObj?.name ||
            "";
          const rawDistrictName =
            entry.districtName ||
            areaObj?.district?.name ||
            districtObj?.name ||
            "";
          const rawRegionName =
            entry.areaName ||
            areaObj?.name ||
            record?.region ||
            "";
          const { stateName, districtName, regionName } = resolveTreeLocationLabels({
            tagId: displayId,
            lat: coords.lat,
            lng: coords.lng,
            treeName: record.treeName,
            species: record.species,
            taskTitle: entry.taskTitle,
            areaNames: entry.areaNames,
            stateName: rawStateName,
            districtName: rawDistrictName,
            regionName: rawRegionName,
          });
          const locationLabel = [stateName, districtName, regionName]
            .map((v) => String(v || "").trim())
            .filter(Boolean)
            .join(", ") || "—";

          return {
            uin: displayId !== "UNKNOWN" ? displayId : "UNKNOWN-UIN",
            id: record._id || record.id || "UNKNOWN-ID",
            treeName: record.treeName || record.species || "Unknown Tree",
            species: record.species || record.treeName || "Unknown Species",
            height: record.height || record.estimatedHeight || "0",
            diameter: record.girth || record.diameter || record.estimatedGirth || "0",
            health: record.condition || record.treeHealth || record.health || "HEALTHY",
            stateName: String(stateName || "").trim(),
            districtName: String(districtName || "").trim(),
            regionName: String(regionName || "").trim(),
            locationLabel,
            lat: coords.lat !== 0 || coords.lng !== 0 ? coords.lat : "0",
            lng: coords.lat !== 0 || coords.lng !== 0 ? coords.lng : "0",
            timestamp: record.timestamp || record.createdAt ? new Date(record.timestamp || record.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : "Unknown Time",
            rawDate: record.timestamp || record.createdAt ? new Date(record.timestamp || record.createdAt).getTime() : 0,
            photo: { url: photoUrl },
            photos: record.photos || [],
          };
        };

        const rawMapped = entries
          .filter((e) => e.record && Object.keys(e.record).length > 0)
          .map((e) => mapRecord(e));

        const resolvedCoords = spreadDuplicateCoordinates(
          rawMapped.map((r: any, idx: number) => ({
            key: String(
              r.id !== "UNKNOWN-ID" ? r.id : r.uin !== "UNKNOWN-UIN" ? r.uin : `row-${idx}`,
            ),
            lat: r.lat,
            lng: r.lng,
          })),
        );
        const allTreeRecords = rawMapped.map((r: any, idx: number) => ({
          ...r,
          lat: resolvedCoords[idx]?.latText ?? r.lat,
          lng: resolvedCoords[idx]?.lngText ?? r.lng,
        }));

        if (allTreeRecords.length > 0) {
          // Sort by descending rawDate so newest registrations appear on top
          allTreeRecords.sort((a, b) => b.rawDate - a.rawDate);

          setRecords(allTreeRecords);
        } else {
          setRecords([]);
        }
      } catch (err) {
        console.error("Error fetching tree records:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchTreeRecords();
  }, []);

  const openEditModal = (record: any) => {
    setEditingRecord({ ...record });
    setIsEditModalOpen(true);
  };

  const handleUpdateTree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setIsUpdating(true);

    try {
      const payload = {
        treeName: editingRecord.treeName,
        species: editingRecord.species,
        height: Number(editingRecord.height),
        diameter: Number(editingRecord.diameter),
        treeHealth: editingRecord.health
      };

      const extRes = await fetch(`${API_BASE_URL}/api/admin/tree-records/${editingRecord.id}`, {
        method: "PATCH",
        headers: {
          "Authorization": `Bearer ${getAuthToken()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (extRes.ok) {
        toast.success("Tree record updated successfully!");
        setRecords((prev) =>
          prev.map((r) => (r.id === editingRecord.id ? editingRecord : r))
        );
      } else {
        toast.error("Server returned an error, failed to update tree record.");
      }
    } catch (err) {
      toast.error("API offline or network error. Update failed.");
    } finally {
      setIsUpdating(false);
      setIsEditModalOpen(false);
      setEditingRecord(null);
    }
  };

  const stateOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      if (!r.stateName) continue;
      counts.set(r.stateName, (counts.get(r.stateName) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [records]);

  const districtOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      if (selectedState !== "all" && r.stateName !== selectedState) continue;
      if (!r.districtName) continue;
      counts.set(r.districtName, (counts.get(r.districtName) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [records, selectedState]);

  const regionOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      if (selectedState !== "all" && r.stateName !== selectedState) continue;
      if (selectedDistrict !== "all" && r.districtName !== selectedDistrict) continue;
      if (!r.regionName) continue;
      counts.set(r.regionName, (counts.get(r.regionName) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [records, selectedState, selectedDistrict]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (selectedState !== "all" && r.stateName !== selectedState) return false;
      if (selectedDistrict !== "all" && r.districtName !== selectedDistrict) return false;
      if (selectedRegion !== "all" && r.regionName !== selectedRegion) return false;
      return true;
    });
  }, [records, selectedState, selectedDistrict, selectedRegion]);

  const hasActiveLocationFilter =
    selectedState !== "all" || selectedDistrict !== "all" || selectedRegion !== "all";

  const totalPages = Math.ceil(filteredRecords.length / itemsPerPage);
  const paginatedRecords = filteredRecords.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  return (
    <div className="space-y-4 animate-in fade-in duration-300 pb-12">
      <PageHeader
        title="Registered Trees"
        description="View synchronized field registrations and telemetry logs captured via mobile operations."
      />

      <Card className="relative overflow-hidden bg-background/40 backdrop-blur-2xl border border-border/30 shadow-2xl rounded-2xl">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-transparent to-indigo-500/5 pointer-events-none" />
        <CardHeader className="bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border-b border-border/40 pb-4 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <CardTitle className="text-sm font-extrabold flex items-center gap-2 text-foreground tracking-tight">
                <Trees className="h-4 w-4 text-emerald-500" />
                Synchronized Field Registrations
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1 font-medium">
                Showing{" "}
                <span className="font-bold text-foreground">{filteredRecords.length}</span>
                {hasActiveLocationFilter && (
                  <>
                    {" "}
                    of <span className="font-bold text-foreground">{records.length}</span>
                  </>
                )}{" "}
                telemetry logs captured via mobile operations.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {loading && (
                <div className="flex items-center gap-2 text-emerald-500 text-sm font-semibold mr-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Syncing Data...</span>
                </div>
              )}
              <Select
                value={selectedState}
                onValueChange={(val) => {
                  setSelectedState(val);
                  setSelectedDistrict("all");
                  setSelectedRegion("all");
                }}
              >
                <SelectTrigger className="h-8 text-xs w-full sm:w-[155px] bg-background/80 border-border/60 rounded-lg">
                  <SelectValue placeholder="All States" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All States ({records.length})</SelectItem>
                  {stateOptions.map((opt) => (
                    <SelectItem key={opt.name} value={opt.name}>
                      {opt.name} ({opt.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={selectedDistrict}
                onValueChange={(val) => {
                  setSelectedDistrict(val);
                  setSelectedRegion("all");
                }}
              >
                <SelectTrigger className="h-8 text-xs w-full sm:w-[170px] bg-background/80 border-border/60 rounded-lg">
                  <SelectValue placeholder="All Districts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Districts</SelectItem>
                  {districtOptions.map((opt) => (
                    <SelectItem key={opt.name} value={opt.name}>
                      {opt.name} ({opt.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={selectedRegion}
                onValueChange={(val) => setSelectedRegion(val)}
              >
                <SelectTrigger className="h-8 text-xs w-full sm:w-[175px] bg-background/80 border-border/60 rounded-lg">
                  <SelectValue placeholder="All Regions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Regions</SelectItem>
                  {regionOptions.map((opt) => (
                    <SelectItem key={opt.name} value={opt.name}>
                      {opt.name} ({opt.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {hasActiveLocationFilter && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedState("all");
                    setSelectedDistrict("all");
                    setSelectedRegion("all");
                  }}
                  className="h-8 px-2.5 text-xs font-semibold rounded-lg"
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1" />
                  Reset
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <div className="overflow-x-auto relative z-10">
          <Table>
            <TableHeader className="bg-muted/40 backdrop-blur-md border-b border-border/40">
              <TableRow className="hover:bg-transparent border-none">
                <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 pl-6 whitespace-nowrap">Transponder / UIN</TableHead>
                <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">Photo</TableHead>
                <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">Asset Classification</TableHead>
                <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">Physical Metrics</TableHead>
                <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">Condition</TableHead>
                <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">State, District, Region</TableHead>
                <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 whitespace-nowrap">GPS Telemetry</TableHead>
                <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 text-right pr-6 whitespace-nowrap">Timestamp</TableHead>
                <TableHead className="font-extrabold text-[11px] uppercase tracking-widest text-muted-foreground py-4 text-right pr-6 whitespace-nowrap">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/40">
              {loading && records.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-32 text-center">
                    <div className="flex flex-col items-center justify-center text-muted-foreground gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
                      <span className="text-sm font-medium">Fetching field registrations...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredRecords.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-40 text-center">
                    <div className="flex flex-col items-center justify-center text-muted-foreground gap-3">
                      <div className="h-12 w-12 rounded-2xl bg-muted/60 flex items-center justify-center text-muted-foreground/60">
                        <Trees className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">No field registrations found</p>
                      <p className="text-xs text-muted-foreground">
                        {hasActiveLocationFilter
                          ? "No tree records match the selected State, District, or Region filter."
                          : "Currently there are no synchronized tree records."}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedRecords.map((record, i) => (
                  <TableRow key={i} className="hover:bg-muted/30 transition-all duration-300 group border-b border-border/20 bg-transparent hover:shadow-md hover:-translate-y-0.5 relative z-10">
                    <TableCell className="pl-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-mono font-extrabold text-foreground flex items-center gap-1.5 group-hover:text-primary transition-colors tracking-tight">
                        {record.uin}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-1 truncate max-w-[150px] font-mono bg-muted/50 px-1.5 py-0.5 rounded border border-border/40 inline-block">
                        {record.id}
                      </div>
                    </TableCell>
                    <TableCell className="py-4 whitespace-nowrap">
                      {record.photo?.url ? (
                        <Dialog>
                          <DialogTrigger asChild>
                            <img
                              src={record.photo.url}
                              onError={(e) => { e.currentTarget.src = "https://placehold.co/150x150/e2e8f0/64748b?text=Photo+Unavailable" }}
                              alt="Tree"
                              className="h-12 w-12 rounded-lg object-cover border border-border/40 shadow-sm cursor-pointer hover:opacity-80 transition-opacity"
                            />
                          </DialogTrigger>
                          <DialogContent className="sm:max-w-3xl p-6 bg-background/95 backdrop-blur-xl border-border/40 shadow-2xl overflow-y-auto max-h-[90vh] rounded-2xl">
                            <h2 className="text-xl font-bold mb-4 font-display">Tree Photos ({record.photos?.length || 1})</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {record.photos && record.photos.length > 0 ? record.photos.map((p: any, idx: number) => {
                                const imgUrl = resolveUploadUrl(p, API_BASE_URL);
                                if (!imgUrl) return null;
                                return (
                                  <div key={idx} className="space-y-2 bg-muted/20 p-2 rounded-xl border border-border/30">
                                    <img src={imgUrl} onError={(e) => { e.currentTarget.src = "https://placehold.co/600x400/e2e8f0/64748b?text=Photo+Unavailable" }} alt={`Tree ${p.category || idx}`} className="w-full h-auto max-h-[60vh] rounded-lg object-contain shadow-md" />
                                    {p.category && <p className="text-sm font-bold text-center text-muted-foreground mt-2">{p.category.replace(/_/g, ' ')}</p>}
                                  </div>
                                );
                              }) : (
                                <div className="space-y-2 bg-muted/20 p-2 rounded-xl border border-border/30">
                                  <img src={record.photo.url} onError={(e) => { e.currentTarget.src = "https://placehold.co/600x400/e2e8f0/64748b?text=Photo+Unavailable" }} alt="Tree" className="w-full h-auto max-h-[60vh] rounded-lg object-contain shadow-md" />
                                </div>
                              )}
                            </div>
                          </DialogContent>
                        </Dialog>
                      ) : (
                        <div className="h-12 w-12 rounded-lg bg-muted/40 flex items-center justify-center border border-border/40 text-muted-foreground/40 shadow-inner">
                          <Trees className="h-5 w-5" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="py-4 whitespace-nowrap">
                      <div className="text-sm font-extrabold text-foreground">{record.treeName}</div>
                      <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1">{record.species}</div>
                    </TableCell>
                    <TableCell className="py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] px-2 py-0.5 font-mono font-bold bg-muted/40 border-border/50 shadow-sm">H: {record.height}m</Badge>
                        <Badge variant="outline" className="text-[10px] px-2 py-0.5 font-mono font-bold bg-muted/40 border-border/50 shadow-sm">D: {record.diameter}cm</Badge>
                      </div>
                    </TableCell>
                    <TableCell className="py-4 whitespace-nowrap">
                      <Badge className="bg-gradient-to-r from-emerald-500/20 to-teal-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-bold shadow-sm px-2.5 py-1 h-6 flex items-center gap-1.5 w-max rounded-full">
                        <Activity className="h-3.5 w-3.5" />
                        {record.health}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-4 whitespace-nowrap">
                      <div className="text-xs font-semibold text-foreground bg-muted/30 px-2.5 py-1.5 rounded-lg inline-block border border-border/40">
                        {record.locationLabel}
                      </div>
                    </TableCell>
                    <TableCell className="py-4 whitespace-nowrap">
                      <div className="text-xs font-mono font-semibold text-muted-foreground bg-muted/40 px-2 py-1.5 rounded-lg inline-block border border-border/40 shadow-sm group-hover:bg-muted/60 transition-colors">
                        {record.lat}, {record.lng}
                      </div>
                    </TableCell>
                    <TableCell className="py-4 text-xs text-muted-foreground font-medium text-right pr-6 whitespace-nowrap">
                      {record.timestamp}
                    </TableCell>
                    <TableCell className="py-4 text-right pr-6 whitespace-nowrap">
                      <Button size="icon" variant="outline" onClick={() => openEditModal(record)} className="h-8 w-8 rounded-full bg-background border-border/50 text-muted-foreground hover:text-emerald-600 hover:bg-emerald-500/10 hover:border-emerald-500/30 shadow-sm transition-all">
                        <Edit2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Controls */}
        {/* Premium Pagination Controls */}
        {filteredRecords.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 border-t border-border/40 bg-muted/10 backdrop-blur-md gap-4 relative z-10">
            <div className="flex items-center gap-4">
              <div className="text-sm text-muted-foreground font-semibold">
                Showing <span className="text-foreground">{Math.min(filteredRecords.length, (currentPage - 1) * itemsPerPage + 1)}</span> to <span className="text-foreground">{Math.min(filteredRecords.length, currentPage * itemsPerPage)}</span> of <span className="text-foreground">{filteredRecords.length}</span> entries
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground font-semibold">Show</span>
                <Select value={itemsPerPage.toString()} onValueChange={(v) => setItemsPerPage(Number(v))}>
                  <SelectTrigger className="h-8 text-sm w-[70px] rounded-lg border-border/50 bg-background/60 hover:bg-background/80 transition-colors shadow-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg shadow-xl border-border/50 bg-card/95 backdrop-blur-xl">
                    <SelectItem value="5">5</SelectItem>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-2 bg-background/40 p-1 rounded-xl border border-border/40 shadow-sm">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="h-8 px-4 text-sm font-bold rounded-lg hover:bg-background hover:shadow-sm transition-all text-muted-foreground hover:text-foreground"
              >
                Previous
              </Button>
              <div className="text-sm font-extrabold px-3 py-1 bg-background rounded-lg shadow-sm border border-border/50 text-primary">
                Page {currentPage} of {Math.max(1, totalPages)}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages || totalPages === 0}
                className="h-8 px-4 text-sm font-bold rounded-lg hover:bg-background hover:shadow-sm transition-all text-muted-foreground hover:text-foreground"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Update Tree Record</DialogTitle>
            <DialogDescription>
              Make changes to the tree data here. Click save when you're done.
            </DialogDescription>
          </DialogHeader>
          {editingRecord && (
            <form onSubmit={handleUpdateTree}>
              <div className="space-y-4 py-2">
                <div className="bg-muted/30 p-3 rounded-lg border border-border/50 text-xs space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground font-semibold">Transponder / UIN:</span>
                    <span className="font-mono font-bold bg-background px-1.5 py-0.5 rounded border border-border/40">{editingRecord.uin}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground font-semibold">System ID:</span>
                    <span className="font-mono text-[10px] text-muted-foreground">{editingRecord.id}</span>
                  </div>
                  <div className="flex justify-between items-center gap-3">
                    <span className="text-muted-foreground font-semibold shrink-0">State, District, Region:</span>
                    <span className="text-right font-medium">{editingRecord.locationLabel}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground font-semibold">GPS Telemetry:</span>
                    <span className="font-mono">{editingRecord.lat}, {editingRecord.lng}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground font-semibold">Registered On:</span>
                    <span>{editingRecord.timestamp}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="treeName">Tree Name</Label>
                    <Input id="treeName" value={editingRecord.treeName || ""} onChange={(e) => setEditingRecord({ ...editingRecord, treeName: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="species">Species</Label>
                    <Input id="species" value={editingRecord.species || ""} onChange={(e) => setEditingRecord({ ...editingRecord, species: e.target.value })} />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="height">Height (m)</Label>
                    <Input id="height" type="number" step="0.1" value={editingRecord.height || ""} onChange={(e) => setEditingRecord({ ...editingRecord, height: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="diameter">Diameter (cm)</Label>
                    <Input id="diameter" type="number" step="0.1" value={editingRecord.diameter || ""} onChange={(e) => setEditingRecord({ ...editingRecord, diameter: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="health">Condition</Label>
                    <Select value={editingRecord.health} onValueChange={(val) => setEditingRecord({ ...editingRecord, health: val })}>
                      <SelectTrigger>
                        <SelectValue placeholder="Condition" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="HEALTHY">HEALTHY</SelectItem>
                        <SelectItem value="DISEASED">DISEASED</SelectItem>
                        <SelectItem value="AT_RISK">AT_RISK</SelectItem>
                        <SelectItem value="DEAD">DEAD</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter className="mt-4 pt-4 border-t border-border/40">
                <Button type="button" variant="outline" onClick={() => setIsEditModalOpen(false)}>Cancel</Button>
                <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white" disabled={isUpdating}>
                  {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Changes
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
}
