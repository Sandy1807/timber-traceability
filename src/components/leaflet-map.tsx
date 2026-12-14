import { useEffect, useState } from "react";
import type { Tree, Region } from "@/lib/mock/data";

export interface MapTreePhoto {
  url: string;
  category?: string;
}

export interface MapTree extends Tree {
  recordId?: string;
  aadharNumber?: string;
  uhid?: string;
  epc?: string;
  photoUrl?: string;
  galleryPhotos?: MapTreePhoto[];
  stateName?: string;
  districtName?: string;
  areaName?: string;
  areaNames?: string[];
  locationLabel?: string;
  regionIds?: string[];
  districtIds?: string[];
  taskTitle?: string;
  scannedBy?: string;
  notes?: string;
  healthLabel?: string;
  scannedAt?: string;
  latText?: string;
  lngText?: string;
}

interface Props {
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
}

export function LeafletMap(props: Props) {
  const [Comp, setComp] = useState<React.ComponentType<Props> | null>(null);
  useEffect(() => {
    import("./leaflet-map-client").then((m) => setComp(() => m.MapClient));
  }, []);
  if (!Comp) {
    return (
      <div
        className="grid w-full place-items-center rounded-xl border bg-muted text-sm text-muted-foreground"
        style={{ height: props.height ?? "70vh" }}
      >
        Loading map…
      </div>
    );
  }
  return <Comp {...props} />;
}
