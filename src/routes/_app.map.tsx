import { API_BASE_URL } from "@/lib/api-client";
import { resolveUploadUrl } from "@/lib/upload-url";
import { spreadDuplicateCoordinates } from "@/lib/gps-display";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LeafletMap, type MapTree } from "@/components/leaflet-map";
import type { TreeStatus } from "@/lib/mock/data";
import { MapPin, Trees, X, Ruler, Clock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";

const search = z.object({ tag: fallback(z.string().optional(), undefined), region: fallback(z.string().optional(), undefined) });

const UTTARAKHAND_CENTER: [number, number] = [30.0668, 79.0193];

export const Route = createFileRoute("/_app/map")({
  head: () => ({ meta: [{ title: "Forest Map — Timber Traceability" }] }),
  validateSearch: zodValidator(search),
  component: Page,
});

function Page() {
  const { tag, region: initRegion } = Route.useSearch();
  const [region, setRegion] = useState<string>(initRegion ?? "all");
  const [trees, setTrees] = useState<MapTree[]>([]);
  const [totalRecordsCount, setTotalRecordsCount] = useState<number>(0);
  const [areas, setAreas] = useState<{ id: string; name: string }[]>([]);
  const [selectedTrees, setSelectedTrees] = useState<MapTree[] | null>(null);
  const [loading, setLoading] = useState(true);

  const getAuthToken = () => {
    try {
      const sessionToken = JSON.parse(localStorage.getItem("tts.session") || "{}")?.token;
      if (sessionToken) return sessionToken;
    } catch { }
    return localStorage.getItem("adminToken") || localStorage.getItem("token") || "";
  };

  useEffect(() => {
    const loadMapData = async () => {
      setLoading(true);
      try {
        const headers = {
          "Authorization": `Bearer ${getAuthToken()}`,
          "Content-Type": "application/json",
        };

        const [tasksRes, areasRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/admin/tasks`, { headers }).catch(() => null),
          fetch(`${API_BASE_URL}/api/locations/assignment-areas`, { headers }).catch(() => null),
        ]);

        if (areasRes?.ok) {
          const areasJson = await areasRes.json().catch(() => null);
          const areaList = Array.isArray(areasJson) ? areasJson : (areasJson?.data || []);
          setAreas(areaList.filter((a: any) => a?.id && a?.name));
        }

        if (tasksRes?.ok) {
          const tasksData = await tasksRes.json().catch(() => null);
          const rawTasks = tasksData?.tasks || tasksData?.data || (Array.isArray(tasksData) ? tasksData : []);

          const recordMetaMap = new Map<
            string,
            { aadhar?: string; regionId: string; areaName: string; fallbackRecord: any }
          >();

          rawTasks.forEach((task: any) => {
            const taskRegion = task.area?.id || task.assignmentAreaId || task.districtId || "";
            const areaName = task.area?.name || "";
            if (Array.isArray(task.treeRecords)) {
              task.treeRecords.forEach((record: any, idx: number) => {
                const aadhar = record.aadharNumber || record.tagId;
                const dedupeKey = aadhar || record.id || record._id || `${task.id || "task"}-${idx}`;
                if (!recordMetaMap.has(dedupeKey)) {
                  recordMetaMap.set(dedupeKey, {
                    aadhar,
                    regionId: taskRegion,
                    areaName,
                    fallbackRecord: record,
                  });
                }
              });
            }
          });

          setTotalRecordsCount(recordMetaMap.size);

          const scannedTrees = await Promise.all(
            Array.from(recordMetaMap.entries()).map(async ([dedupeKey, meta]) => {
              if (meta.aadhar) {
                try {
                  const res = await fetch(
                    `${API_BASE_URL}/api/trees/scan?aadharNumber=${encodeURIComponent(meta.aadhar)}`,
                    { headers },
                  );
                  if (res.ok) {
                    const data = await res.json().catch(() => null);
                    const tree = data?.data || data;
                    const resolved = Array.isArray(tree) ? tree[0] : tree;
                    if (resolved && Object.keys(resolved).length > 0) {
                      return { dedupeKey, record: resolved, meta };
                    }
                  }
                } catch {
                  // Fall back to inline record from task.treeRecords below
                }
              }
              return { dedupeKey, record: meta.fallbackRecord, meta };
            }),
          );

          const mappedTrees: (MapTree & { _stableKey: string })[] = scannedTrees
            .filter((entry) => entry.record && Object.keys(entry.record).length > 0)
            .map(({ dedupeKey, record, meta }) => {
              const hasCoords = Array.isArray(record.gpsLocation?.coordinates) && record.gpsLocation.coordinates.length >= 2;
              const lat = Number(hasCoords ? record.gpsLocation.coordinates[1] : (record.lat ?? record.latitude ?? 0));
              const lng = Number(hasCoords ? record.gpsLocation.coordinates[0] : (record.lng ?? record.longitude ?? 0));
              const tagId = record.aadharNumber || record.tagId || record.uin || record.id || dedupeKey;
              const rawCond = String(record.condition || record.treeHealth || record.health || "").toUpperCase();
              let status: TreeStatus = "Active";
              if (rawCond.includes("INSPECT")) status = "Under Inspection";
              else if (rawCond.includes("HARVEST")) status = "Harvested";
              else if (rawCond.includes("ARCHIV")) status = "Archived";

              const photoUrl =
                resolveUploadUrl(record.photos?.find((p: any) => p.category === "FULL_PHOTO"), API_BASE_URL) ||
                resolveUploadUrl(record.photos?.[0], API_BASE_URL) ||
                resolveUploadUrl(record.photo, API_BASE_URL);
              const rawDate = record.timestamp || record.createdAt;

              return {
                _stableKey: String(record._id || record.id || tagId),
                tagId,
                name: record.treeName || record.species || tagId,
                species: record.species || record.treeName || "Unknown Species",
                regionId: record.assignmentAreaId || meta.regionId || "",
                areaName: record.area?.name || meta.areaName || "",
                lat,
                lng,
                age: Number(record.age || 0),
                diameter: Number(record.girth ?? record.diameter ?? record.estimatedGirth ?? 0),
                height: Number(record.height ?? record.estimatedHeight ?? 0),
                status,
                healthLabel: record.condition || record.treeHealth || record.health || status,
                lastInspection: record.updatedAt || record.createdAt || "",
                registeredAt: rawDate || "",
                scannedAt: rawDate
                  ? new Date(rawDate).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
                  : "",
                photoUrl,
                photos: [],
              };
            })
            .filter((t) => Number.isFinite(t.lat) && Number.isFinite(t.lng) && (t.lat !== 0 || t.lng !== 0));

          const resolvedCoords = spreadDuplicateCoordinates(
            mappedTrees.map((t) => ({
              key: t._stableKey,
              lat: t.lat,
              lng: t.lng,
            })),
          );
          const spreadTrees: MapTree[] = mappedTrees.map(({ _stableKey: _ignored, ...t }, idx) => ({
            ...t,
            lat: resolvedCoords[idx]?.lat ?? t.lat,
            lng: resolvedCoords[idx]?.lng ?? t.lng,
            latText: resolvedCoords[idx]?.latText,
            lngText: resolvedCoords[idx]?.lngText,
          }));

          setTrees(spreadTrees);
        }
      } catch (err) {
        console.error("Failed to load forest map data:", err);
      } finally {
        setLoading(false);
      }
    };

    loadMapData();
  }, []);

  const visible = useMemo(
    () => trees.filter((t) => region === "all" || t.regionId === region),
    [trees, region]
  );

  const focused = tag ? trees.find((t) => t.tagId === tag) : undefined;
  const center: [number, number] = focused
    ? [focused.lat, focused.lng]
    : visible.length > 0
      ? [visible[0].lat, visible[0].lng]
      : UTTARAKHAND_CENTER;
  const zoom = focused ? 15 : visible.length > 0 ? 12 : 8;

  const missingGpsCount = region === "all" && totalRecordsCount > visible.length ? totalRecordsCount - visible.length : 0;

  return (
    <div>
      <PageHeader
        title="Forest Map View"
        description={
          loading
            ? "Loading live GPS tree coordinates..."
            : missingGpsCount > 0
              ? `${visible.length} of ${totalRecordsCount} registered trees plotted (${missingGpsCount} missing GPS coordinates)`
              : `${visible.length} registered trees plotted from API`
        }
        action={
          <div className="flex items-center gap-2">
            {visible.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedTrees(visible)}
                className="text-xs font-semibold"
              >
                <Trees className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                View All ({visible.length})
              </Button>
            )}
            <Select
              value={region}
              onValueChange={(val) => {
                setRegion(val);
                setSelectedTrees(null);
              }}
            >
              <SelectTrigger className="min-w-[200px]"><SelectValue /></SelectTrigger>
              <SelectContent className="z-[9999]">
                <SelectItem value="all">All areas</SelectItem>
                {areas.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        }
      />
      <div className={`grid gap-4 ${selectedTrees && selectedTrees.length > 0 ? "lg:grid-cols-3" : "grid-cols-1"}`}>
        <Card className={`p-2 ${selectedTrees && selectedTrees.length > 0 ? "lg:col-span-2" : ""}`}>
          <LeafletMap
            trees={visible}
            regions={[]}
            center={center}
            zoom={zoom}
            height="78vh"
            onClusterClick={(clusterTrees) => setSelectedTrees(clusterTrees)}
          />
        </Card>

        {selectedTrees && selectedTrees.length > 0 && (
          <Card className="p-0 overflow-hidden flex flex-col max-h-[78vh] border-emerald-500/30 shadow-md">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-emerald-50/70">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-emerald-600" />
                  <span>{selectedTrees.length} Scanned {selectedTrees.length === 1 ? "Tree" : "Trees"}</span>
                </h3>
                <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                  {selectedTrees[0].areaName || `${selectedTrees[0].lat.toFixed(4)}, ${selectedTrees[0].lng.toFixed(4)}`}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setSelectedTrees(null)}
                aria-label="Close scanned trees list"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
              {selectedTrees.map((tree, idx) => (
                <div
                  key={`${tree.tagId}-${idx}`}
                  className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-2xs space-y-2 hover:border-emerald-400/60 transition-colors"
                >
                  <div className="flex items-start gap-2.5">
                    {tree.photoUrl ? (
                      <img
                        src={tree.photoUrl}
                        alt={tree.name}
                        className="h-12 w-12 rounded-lg object-cover border shrink-0 bg-slate-100"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                        <Trees className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {idx + 1}. {tree.name}
                        </div>
                        <Badge
                          variant="outline"
                          className="text-[9px] font-bold shrink-0 bg-emerald-50 text-emerald-700 border-emerald-200"
                        >
                          {tree.healthLabel || tree.status}
                        </Badge>
                      </div>
                      <div className="text-[11px] font-mono text-emerald-700 font-semibold mt-0.5 truncate">
                        {tree.tagId}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{tree.species}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-100 text-[10px] text-slate-600">
                    <div className="flex items-center gap-1">
                      <Ruler className="h-3 w-3 text-slate-400 shrink-0" />
                      <span>H: {tree.height || 0}m · G: {tree.diameter || 0}cm</span>
                    </div>
                    <div className="flex items-center gap-1 justify-end font-mono">
                      <span>{tree.latText ?? tree.lat.toFixed(6)}, {tree.lngText ?? tree.lng.toFixed(7)}</span>
                    </div>
                  </div>
                  {tree.scannedAt && (
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>Scanned: {tree.scannedAt}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-[#22c55e]" /> Active</span>
        <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-[#f59e0b]" /> Under Inspection</span>
        <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-[#a16207]" /> Harvested / Archived</span>
      </div>
    </div>
  );
}
