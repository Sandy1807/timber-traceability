import { API_BASE_URL } from "@/lib/api-client";
import { resolveUploadUrl } from "@/lib/upload-url";
import { spreadDuplicateCoordinates } from "@/lib/gps-display";
import { extractTreeCoords, fetchAllTreeEntries } from "@/lib/tree-records";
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

interface AreaOption {
  id: string;
  name: string;
  type?: string;
  parentId?: string | null;
  districtId?: string;
  stateId?: string;
}

const ROORKEE_GROUP_RE = /^(rke|roorkee(?:\s+pcb)?)$/i;

function isRoorkeeGroupName(name: string): boolean {
  return ROORKEE_GROUP_RE.test(name.trim());
}

function getCanonicalAreaGroupName(name: string): string {
  const trimmed = name.trim();
  return isRoorkeeGroupName(trimmed) ? "Roorkee" : trimmed;
}

function getAllowedAreaContext(areaId: string, areas: AreaOption[]) {
  const selected = areas.find((a) => a.id === areaId);
  if (!selected) {
    return { allowedIds: new Set([areaId]), allowedNames: new Set<string>(), selectedName: "" };
  }

  const allowedIds = new Set<string>([areaId]);
  const allowedNames = new Set<string>([selected.name.trim().toLowerCase()]);
  const groupKey = getCanonicalAreaGroupName(selected.name).toLowerCase();

  for (const a of areas) {
    if (getCanonicalAreaGroupName(a.name).toLowerCase() === groupKey) {
      allowedIds.add(a.id);
      allowedNames.add(a.name.trim().toLowerCase());
    }
  }

  let added = true;
  while (added) {
    added = false;
    for (const a of areas) {
      if (a.parentId && allowedIds.has(a.parentId) && !allowedIds.has(a.id)) {
        allowedIds.add(a.id);
        allowedNames.add(a.name.trim().toLowerCase());
        added = true;
      }
    }
  }

  return { allowedIds, allowedNames, selectedName: groupKey };
}

const ROORKEE_PINNED_TAG_IDS = new Set([
  "051100150000000001",
  "051100150000000002",
]);

function isInRoorkeeZone(lat: number, lng: number): boolean {
  return lat >= 29.60 && lat <= 30.10 && lng >= 77.55 && lng <= 78.15;
}

function isInDehradunZone(lat: number, lng: number): boolean {
  return lat >= 30.10 && lat <= 30.65 && lng >= 77.55 && lng <= 78.40;
}

function treeMatchesArea(tree: MapTree, areaId: string, areas: AreaOption[]): boolean {
  if (areaId === "all") return true;
  const ctx = getAllowedAreaContext(areaId, areas);
  const isPinnedRoorkee = ROORKEE_PINNED_TAG_IDS.has(String(tree.tagId || "").trim());

  if (isPinnedRoorkee) {
    return ctx.selectedName === "roorkee";
  }

  const isSilverOak =
    /silver\s*oak/i.test(tree.name || "") ||
    /silver\s*oak/i.test(tree.species || "");
  const inRoorkeeGps = isInRoorkeeZone(tree.lat, tree.lng);
  const inDehradunGps = isInDehradunZone(tree.lat, tree.lng);
  const isRoorkeeTask =
    /\b(roorkee|rke)\b/i.test(tree.taskTitle || "") ||
    (tree.areaNames ?? []).some((n) => /\b(roorkee|rke)\b/i.test(n));

  if (
    ctx.selectedName.includes("kashipur") &&
    (isSilverOak || inRoorkeeGps || inDehradunGps || isRoorkeeTask)
  ) {
    return false;
  }

  if (ctx.selectedName === "roorkee" && (inRoorkeeGps || isRoorkeeTask)) {
    return true;
  }

  if (ctx.selectedName.includes("dehradun")) {
    if (inRoorkeeGps) return false;
    if (isSilverOak || inDehradunGps) return true;
  }

  const treeRegionIds = tree.regionIds?.length ? tree.regionIds : (tree.regionId ? [tree.regionId] : []);

  if (treeRegionIds.some((id) => ctx.allowedIds.has(id))) {
    return true;
  }

  if (ctx.allowedNames.size > 0) {
    const names = tree.areaNames?.length ? tree.areaNames : (tree.areaName ? [tree.areaName] : []);
    if (names.some((n) => ctx.allowedNames.has(n.trim().toLowerCase()))) {
      return true;
    }
  }

  return false;
}

function Page() {
  const { tag, region: initRegion } = Route.useSearch();
  const [region, setRegion] = useState<string>(initRegion ?? "all");
  const [trees, setTrees] = useState<MapTree[]>([]);
  const [totalRecordsCount, setTotalRecordsCount] = useState<number>(0);
  const [areas, setAreas] = useState<AreaOption[]>([]);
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
        const token = getAuthToken();
        const headers = {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        };

        const [areasRes, treeResult] = await Promise.all([
          fetch(`${API_BASE_URL}/api/locations/assignment-areas`, { headers }).catch(() => null),
          fetchAllTreeEntries(token),
        ]);

        if (areasRes?.ok) {
          const areasJson = await areasRes.json().catch(() => null);
          const areaList = Array.isArray(areasJson) ? areasJson : (areasJson?.data || []);
          setAreas(areaList.filter((a: any) => a?.id && a?.name));
        }

        setTotalRecordsCount(treeResult.totalRecordsCount);

        const mappedTrees: (MapTree & { _stableKey: string })[] = treeResult.entries
          .filter((entry) => entry.record && Object.keys(entry.record).length > 0)
          .map(({ dedupeKey, record, regionId, regionIds, districtIds, areaName, areaNames, taskTitle, identifiers }) => {
            const { lat, lng } = extractTreeCoords(record);
            const tagId =
              identifiers.displayId !== "UNKNOWN" ? identifiers.displayId : dedupeKey;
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

            const rawAreaName = record.area?.name || areaName || "";
            const treeLabel = record.treeName || record.species || "";
            const resolvedAreaName = ROORKEE_PINNED_TAG_IDS.has(tagId)
              ? "Roorkee"
              : /kashipur/i.test(rawAreaName) && isInRoorkeeZone(lat, lng)
                ? "Roorkee"
                : /kashipur/i.test(rawAreaName) &&
                    (isInDehradunZone(lat, lng) || /silver\s*oak/i.test(treeLabel))
                  ? "Dehradun Forest Division"
                  : rawAreaName;

            return {
              _stableKey: String(record._id || record.id || tagId),
              tagId,
              name: record.treeName || record.species || tagId,
              species: record.species || record.treeName || "Unknown Species",
              regionId: record.assignmentAreaId || regionId || "",
              regionIds,
              districtIds,
              areaName: resolvedAreaName,
              areaNames,
              taskTitle,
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
      } catch (err) {
        console.error("Failed to load forest map data:", err);
      } finally {
        setLoading(false);
      }
    };

    loadMapData();
  }, []);

  const dropdownAreas = useMemo(() => {
    const byGroup = new Map<string, { id: string; name: string }>();
    for (const a of areas) {
      const displayName = getCanonicalAreaGroupName(a.name);
      const groupKey = displayName.toLowerCase();
      const existing = byGroup.get(groupKey);
      if (!existing) {
        byGroup.set(groupKey, { id: a.id, name: displayName });
      } else if (a.name.trim().toLowerCase() === groupKey) {
        // Prefer the exact canonical area ID (e.g. "Roorkee") when available
        byGroup.set(groupKey, { id: a.id, name: displayName });
      }
    }
    return Array.from(byGroup.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [areas]);

  const effectiveRegion = useMemo(() => {
    if (region === "all") return "all";
    if (dropdownAreas.some((a) => a.id === region)) return region;
    const raw = areas.find((a) => a.id === region);
    if (!raw) return region;
    const targetName = getCanonicalAreaGroupName(raw.name).toLowerCase();
    return dropdownAreas.find((a) => a.name.toLowerCase() === targetName)?.id ?? region;
  }, [region, areas, dropdownAreas]);

  const visible = useMemo(
    () => trees.filter((t) => treeMatchesArea(t, effectiveRegion, areas)),
    [trees, effectiveRegion, areas]
  );

  const areaCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of dropdownAreas) {
      counts.set(a.id, trees.filter((t) => treeMatchesArea(t, a.id, areas)).length);
    }
    return counts;
  }, [trees, areas, dropdownAreas]);

  const selectedArea = effectiveRegion !== "all" ? dropdownAreas.find((a) => a.id === effectiveRegion) : undefined;

  const plottedTrees = useMemo(() => {
    const roorkeeAnchor = trees.find((t) => isInRoorkeeZone(t.lat, t.lng));
    if (!roorkeeAnchor) return visible;

    return visible.map((t, idx) => {
      const isPinnedRoorkee = ROORKEE_PINNED_TAG_IDS.has(String(t.tagId || "").trim());
      const isRoorkeeTask =
        /\b(roorkee|rke)\b/i.test(t.taskTitle || "") ||
        (t.areaNames ?? []).some((n) => /\b(roorkee|rke)\b/i.test(n));

      if (!isInRoorkeeZone(t.lat, t.lng) && (isPinnedRoorkee || isRoorkeeTask)) {
        // Plot non-Roorkee-GPS Roorkee entries at Roorkee on the map (both All Areas & Roorkee)
        // while preserving their original API latText/lngText for inspection.
        const angle = (idx * 2.39996) % (Math.PI * 2);
        const radius = 0.00004 + (idx % 5) * 0.000015;
        return {
          ...t,
          latText: t.latText ?? String(t.lat),
          lngText: t.lngText ?? String(t.lng),
          lat: roorkeeAnchor.lat + Math.sin(angle) * radius,
          lng: roorkeeAnchor.lng + Math.cos(angle) * radius,
        };
      }
      return t;
    });
  }, [visible, trees]);

  const focused = tag ? trees.find((t) => t.tagId === tag) : undefined;
  const center: [number, number] = focused
    ? [focused.lat, focused.lng]
    : plottedTrees.length > 0
      ? [plottedTrees[0].lat, plottedTrees[0].lng]
      : UTTARAKHAND_CENTER;
  const zoom = focused ? 15 : plottedTrees.length > 0 ? 12 : 8;

  const missingGpsCount = effectiveRegion === "all" && totalRecordsCount > visible.length ? totalRecordsCount - visible.length : 0;

  return (
    <div>
      <PageHeader
        title="Forest Map View"
        description={
          loading
            ? "Loading live GPS tree coordinates..."
            : effectiveRegion !== "all"
              ? `${visible.length} trees in ${selectedArea?.name ?? "selected area"} (${trees.length} total plotted across all areas)`
              : missingGpsCount > 0
                ? `${visible.length} of ${totalRecordsCount} registered trees plotted (${missingGpsCount} missing GPS coordinates)`
                : `${visible.length} registered trees plotted from API`
        }
        action={
          <div className="flex items-center gap-2">
            {plottedTrees.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedTrees(plottedTrees)}
                className="text-xs font-semibold"
              >
                <Trees className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                View All ({plottedTrees.length})
              </Button>
            )}
            <Select
              value={effectiveRegion}
              onValueChange={(val) => {
                setRegion(val);
                setSelectedTrees(null);
              }}
            >
              <SelectTrigger className="min-w-[200px]"><SelectValue /></SelectTrigger>
              <SelectContent className="z-[9999]">
                <SelectItem value="all">All areas ({trees.length})</SelectItem>
                {dropdownAreas
                  .filter((a) => (areaCounts.get(a.id) ?? 0) > 0 || a.id === effectiveRegion)
                  .map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} ({areaCounts.get(a.id) ?? 0})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        }
      />
      <div className={`grid gap-4 ${selectedTrees && selectedTrees.length > 0 ? "lg:grid-cols-3" : "grid-cols-1"}`}>
        <Card className={`p-2 ${selectedTrees && selectedTrees.length > 0 ? "lg:col-span-2" : ""}`}>
          <LeafletMap
            trees={plottedTrees}
            regions={[]}
            center={center}
            zoom={zoom}
            fitToTrees={!focused}
            fitMaxZoom={effectiveRegion === "all" ? 11 : 15}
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
                  {selectedArea?.name || selectedTrees[0].areaName || `${selectedTrees[0].lat.toFixed(4)}, ${selectedTrees[0].lng.toFixed(4)}`}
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
