import { MapContainer, TileLayer, Marker, Popup, Polygon, LayersControl, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import type { Region } from "@/lib/mock/data";
import type { MapTree } from "./leaflet-map";
import { useEffect, useMemo, useRef, useState } from "react";

const mk = (color: string) =>
  new L.DivIcon({
    className: "",
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:${color};border:2px solid white;box-shadow:0 0 0 2px rgba(0,0,0,0.35)"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });

const mkCluster = (count: number, color: string) =>
  new L.DivIcon({
    className: "",
    html: `<div style="width:34px;height:34px;border-radius:9999px;background:${color};color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4)">${count}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });

const greenIcon = mk("#22c55e");
const amberIcon = mk("#f59e0b");
const brownIcon = mk("#a16207");

function dotIconForGroup(group: MapTree[]) {
  if (group.some((t) => t.status === "Under Inspection")) return amberIcon;
  if (group.every((t) => t.status === "Harvested" || t.status === "Archived")) return brownIcon;
  return greenIcon;
}

function iconFor(t: MapTree) {
  if (t.status === "Under Inspection") return amberIcon;
  if (t.status === "Harvested" || t.status === "Archived") return brownIcon;
  return greenIcon;
}

function clusterColor(group: MapTree[]) {
  if (group.some((t) => t.status === "Under Inspection")) return "#f59e0b";
  if (group.every((t) => t.status === "Harvested" || t.status === "Archived")) return "#a16207";
  return "#16a34a";
}

function FlyTo({
  center,
  zoom,
  trees,
  fitToTrees,
  fitMaxZoom = 11,
}: {
  center?: [number, number];
  zoom?: number;
  trees: MapTree[];
  fitToTrees?: boolean;
  fitMaxZoom?: number;
}) {
  const map = useMap();
  const lastViewKeyRef = useRef<string>("");

  const viewKey = fitToTrees
    ? `fit:${fitMaxZoom}:${trees.map((t) => `${t.tagId}:${t.lat.toFixed(4)},${t.lng.toFixed(4)}`).join("|")}`
    : `center:${center?.[0] ?? ""},${center?.[1] ?? ""},${zoom ?? ""}`;

  useEffect(() => {
    if (viewKey === lastViewKeyRef.current) return;
    if (fitToTrees && trees.length > 0) {
      const bounds = L.latLngBounds(trees.map((t) => [t.lat, t.lng] as [number, number]));
      if (bounds.isValid()) {
        lastViewKeyRef.current = viewKey;
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: fitMaxZoom });
        return;
      }
    }
    if (center) {
      lastViewKeyRef.current = viewKey;
      map.flyTo(center, zoom ?? map.getZoom(), { duration: 0.6 });
    }
  }, [viewKey, center, zoom, trees, fitToTrees, fitMaxZoom, map]);
  return null;
}

const UNCLUSTER_ZOOM = 13;

interface RenderedMarkerNode {
  key: string;
  position: [number, number];
  group: MapTree[];
}

function ClusteredTreeMarkers({
  trees,
  onMarker,
  onClusterClick,
  onViewDetails,
}: {
  trees: MapTree[];
  onMarker?: (t: MapTree) => void;
  onClusterClick?: (trees: MapTree[]) => void;
  onViewDetails?: (t: MapTree) => void;
}) {
  const map = useMap();
  const [zoomLevel, setZoomLevel] = useState(() => map.getZoom());

  useMapEvents({
    zoom: () => setZoomLevel(map.getZoom()),
    zoomend: () => setZoomLevel(map.getZoom()),
    moveend: () => setZoomLevel(map.getZoom()),
  });

  useEffect(() => {
    setZoomLevel(map.getZoom());
  }, [map, trees]);

  const nodes = useMemo<RenderedMarkerNode[]>(() => {
    // At zoom >= UNCLUSTER_ZOOM, render dots at their exact GPS coordinates.
    // Trees sharing identical coordinates stack at that exact point instead of spreading.
    if (zoomLevel >= UNCLUSTER_ZOOM) {
      const exactBuckets = new Map<string, MapTree[]>();

      trees.forEach((t) => {
        const coordKey = `${t.lat.toFixed(7)},${t.lng.toFixed(7)}`;
        const existing = exactBuckets.get(coordKey);
        if (existing) {
          existing.push(t);
        } else {
          exactBuckets.set(coordKey, [t]);
        }
      });

      return Array.from(exactBuckets.entries()).map(([coordKey, items]) => ({
        key: `dot-${coordKey}`,
        position: [items[0].lat, items[0].lng] as [number, number],
        group: items,
      }));
    }

    const pixelRadius = zoomLevel >= 12 ? 22 : 40;
    const groups: { anchor: L.Point; items: MapTree[] }[] = [];

    trees.forEach((t) => {
      const pt = map.project([t.lat, t.lng], zoomLevel);
      const match = groups.find(
        (g) => Math.hypot(g.anchor.x - pt.x, g.anchor.y - pt.y) <= pixelRadius,
      );
      if (match) {
        match.items.push(t);
      } else {
        groups.push({ anchor: pt, items: [t] });
      }
    });

    return groups.map((g) => {
      const avgLat = g.items.reduce((sum, item) => sum + item.lat, 0) / g.items.length;
      const avgLng = g.items.reduce((sum, item) => sum + item.lng, 0) / g.items.length;
      return {
        key: g.items.map((item, i) => `${item.tagId}-${i}`).join("|"),
        position: [avgLat, avgLng] as [number, number],
        group: g.items,
      };
    });
  }, [trees, map, zoomLevel]);

  return (
    <>
      {nodes.map(({ key, position, group }) => {
        const first = group[0];
        const hasMultiple = group.length > 1;
        const showClusterBadge = hasMultiple && zoomLevel < UNCLUSTER_ZOOM;
        const markerIcon = showClusterBadge
          ? mkCluster(group.length, clusterColor(group))
          : hasMultiple
            ? dotIconForGroup(group)
            : iconFor(first);

        return (
          <Marker
            key={key}
            position={position}
            icon={markerIcon}
            eventHandlers={{
              click: () => {
                onMarker?.(first);
                onClusterClick?.(group);
              },
            }}
          >
            <Popup maxWidth={320}>
              {hasMultiple ? (
                <div style={{ minWidth: 230, maxWidth: 290 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: "#065f46" }}>
                      {group.length} Scanned Trees
                    </div>
                    {showClusterBadge && (
                      <button
                        type="button"
                        onClick={() => map.setView(position, 15, { animate: true })}
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#047857",
                          background: "#ecfdf5",
                          border: "1px solid #a7f3d0",
                          borderRadius: 6,
                          padding: "3px 8px",
                          cursor: "pointer",
                        }}
                      >
                        Zoom In
                      </button>
                    )}
                  </div>
                  <div style={{ maxHeight: 210, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                    {group.map((t, idx) => (
                      <div
                        key={`${t.tagId}-${idx}`}
                        style={{
                          border: "1px solid #e2e8f0",
                          borderRadius: 8,
                          padding: "6px 8px",
                          background: "#f8fafc",
                          fontSize: 11,
                        }}
                      >
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>
                          {idx + 1}. {t.name}
                        </div>
                        <div style={{ color: "#475569", fontFamily: "monospace" }}>Tag: {t.tagId}</div>
                        <div style={{ color: "#475569" }}>
                          {t.species} · {t.healthLabel || t.status}
                        </div>
                        <div style={{ color: "#64748b", fontSize: 10 }}>
                          {t.latText ?? t.lat.toFixed(6)}, {t.lngText ?? t.lng.toFixed(7)}
                        </div>
                        {onViewDetails && (
                          <button
                            type="button"
                            onClick={() => onViewDetails(t)}
                            style={{
                              marginTop: 5,
                              fontSize: 10,
                              fontWeight: 700,
                              color: "#047857",
                              background: "#ecfdf5",
                              border: "1px solid #a7f3d0",
                              borderRadius: 5,
                              padding: "2px 7px",
                              cursor: "pointer",
                            }}
                          >
                            View Details
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ minWidth: 190 }}>
                  <div style={{ fontWeight: 700 }}>{first.name}</div>
                  <div style={{ fontSize: 12, fontFamily: "monospace" }}>Tag: {first.tagId}</div>
                  <div style={{ fontSize: 12 }}>{first.species}</div>
                  <div style={{ fontSize: 12 }}>
                    {first.latText ?? first.lat.toFixed(6)}, {first.lngText ?? first.lng.toFixed(7)}
                  </div>
                  <div style={{ fontSize: 12 }}>Status: {first.healthLabel || first.status}</div>
                  {onViewDetails && (
                    <button
                      type="button"
                      onClick={() => onViewDetails(first)}
                      style={{
                        marginTop: 6,
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#047857",
                        background: "#ecfdf5",
                        border: "1px solid #a7f3d0",
                        borderRadius: 6,
                        padding: "3px 8px",
                        cursor: "pointer",
                      }}
                    >
                      View Details
                    </button>
                  )}
                </div>
              )}
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

export function MapClient({
  trees,
  regions,
  height = "70vh",
  center = [21.5, 80.0],
  zoom = 5,
  fitToTrees = false,
  fitMaxZoom = 11,
  onMarker,
  onClusterClick,
  onViewDetails,
}: {
  trees: MapTree[];
  regions?: Region[];
  height?: string;
  center?: [number, number];
  zoom?: number;
  fitToTrees?: boolean;
  fitMaxZoom?: number;
  onMarker?: (t: MapTree) => void;
  onClusterClick?: (trees: MapTree[]) => void;
  onViewDetails?: (t: MapTree) => void;
}) {
  return (
    <div className="relative z-0 isolate overflow-hidden rounded-xl border" style={{ height }}>
      <MapContainer center={center} zoom={zoom} maxZoom={19} style={{ height: "100%", width: "100%" }} scrollWheelZoom>
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Streets">
            <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} maxNativeZoom={19} />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Satellite">
            <TileLayer attribution='Tiles &copy; Esri' url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" maxZoom={19} maxNativeZoom={18} />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Terrain">
            <TileLayer attribution='&copy; OpenTopoMap' url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png" maxZoom={19} maxNativeZoom={17} />
          </LayersControl.BaseLayer>
        </LayersControl>
        {regions?.map((r) => (
          <Polygon key={r.id} positions={r.bounds} pathOptions={{ color: "#22c55e", weight: 1.5, fillOpacity: 0.08 }}>
            <Popup><strong>{r.name}</strong><br />Officer: {r.officer}<br />{r.area} ha</Popup>
          </Polygon>
        ))}
        <ClusteredTreeMarkers
          trees={trees}
          onMarker={onMarker}
          onClusterClick={onClusterClick}
          onViewDetails={onViewDetails}
        />
        <FlyTo center={center} zoom={zoom} trees={trees} fitToTrees={fitToTrees} fitMaxZoom={fitMaxZoom} />
      </MapContainer>
    </div>
  );
}
