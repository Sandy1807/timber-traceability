import { API_BASE_URL } from "@/lib/api-client";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LeafletMap } from "@/components/leaflet-map";
import type { Tree, TreeStatus } from "@/lib/mock/data";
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
  const [trees, setTrees] = useState<Tree[]>([]);
  const [areas, setAreas] = useState<{ id: string; name: string }[]>([]);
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

          const aadharRegionMap = new Map<string, string>();
          rawTasks.forEach((task: any) => {
            const taskRegion = task.assignmentAreaId || task.districtId || "";
            if (Array.isArray(task.treeRecords)) {
              task.treeRecords.forEach((record: any) => {
                const key = record.aadharNumber || record.tagId;
                if (key && !aadharRegionMap.has(key)) {
                  aadharRegionMap.set(key, taskRegion);
                }
              });
            }
          });

          const scannedTrees = await Promise.all(
            Array.from(aadharRegionMap.keys()).map(async (aadhar) => {
              try {
                const res = await fetch(`${API_BASE_URL}/api/trees/scan?aadharNumber=${encodeURIComponent(aadhar)}`, { headers });
                if (!res.ok) return null;
                const data = await res.json().catch(() => null);
                const tree = data?.data || data;
                return Array.isArray(tree) ? tree[0] : tree;
              } catch {
                return null;
              }
            })
          );

          const mappedTrees: Tree[] = scannedTrees
            .filter((t) => t && Object.keys(t).length > 0)
            .map((record: any) => {
              const hasCoords = Array.isArray(record.gpsLocation?.coordinates) && record.gpsLocation.coordinates.length >= 2;
              const lat = Number(hasCoords ? record.gpsLocation.coordinates[1] : (record.lat ?? record.latitude ?? 0));
              const lng = Number(hasCoords ? record.gpsLocation.coordinates[0] : (record.lng ?? record.longitude ?? 0));
              const tagId = record.aadharNumber || record.tagId || record.uin || record.id || "";
              const rawCond = String(record.condition || record.health || "").toUpperCase();
              let status: TreeStatus = "Active";
              if (rawCond.includes("INSPECT")) status = "Under Inspection";
              else if (rawCond.includes("HARVEST")) status = "Harvested";
              else if (rawCond.includes("ARCHIV")) status = "Archived";

              return {
                tagId,
                name: record.treeName || record.species || tagId,
                species: record.species || record.treeName || "Unknown Species",
                regionId: record.assignmentAreaId || aadharRegionMap.get(tagId) || "",
                lat,
                lng,
                age: Number(record.age || 0),
                diameter: Number(record.girth ?? record.diameter ?? record.estimatedGirth ?? 0),
                height: Number(record.height ?? record.estimatedHeight ?? 0),
                status,
                lastInspection: record.updatedAt || record.createdAt || "",
                registeredAt: record.createdAt || record.timestamp || "",
                photos: [],
              };
            })
            .filter((t) => Number.isFinite(t.lat) && Number.isFinite(t.lng) && (t.lat !== 0 || t.lng !== 0));

          setTrees(mappedTrees);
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

  return (
    <div>
      <PageHeader
        title="Forest Map View"
        description={loading ? "Loading live GPS tree coordinates..." : `${visible.length} registered trees plotted from API`}
        action={
          <Select value={region} onValueChange={setRegion}>
            <SelectTrigger className="min-w-[200px]"><SelectValue /></SelectTrigger>
            <SelectContent className="z-[9999]">
              <SelectItem value="all">All areas</SelectItem>
              {areas.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />
      <Card className="p-2">
        <LeafletMap trees={visible} regions={[]} center={center} zoom={zoom} height="78vh" />
      </Card>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-[#22c55e]" /> Active</span>
        <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-[#f59e0b]" /> Under Inspection</span>
        <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-[#a16207]" /> Harvested / Archived</span>
      </div>
    </div>
  );
}
