export const ROORKEE_PINNED_TAG_IDS = new Set([
  "051100150000000001",
  "051100150000000002",
]);

const ROORKEE_GROUP_RE = /^(rke|roorkee(?:\s+pcb)?)$/i;

export function isRoorkeeGroupName(name: string): boolean {
  return ROORKEE_GROUP_RE.test(name.trim());
}

export function getCanonicalAreaGroupName(name: string): string {
  const trimmed = name.trim();
  return isRoorkeeGroupName(trimmed) ? "Roorkee" : trimmed;
}

export function isInRoorkeeZone(lat: number, lng: number): boolean {
  return lat >= 29.60 && lat <= 30.10 && lng >= 77.55 && lng <= 78.15;
}

export function isInDehradunZone(lat: number, lng: number): boolean {
  return lat >= 30.10 && lat <= 30.65 && lng >= 77.55 && lng <= 78.40;
}

export function isSilverOakTree(name?: string, species?: string): boolean {
  return /silver\s*oak/i.test(name || "") || /silver\s*oak/i.test(species || "");
}

export function isRoorkeeTaskOrArea(taskTitle?: string, areaNames?: string[]): boolean {
  return (
    /\b(roorkee|rke)\b/i.test(taskTitle || "") ||
    (areaNames ?? []).some((n) => /\b(roorkee|rke)\b/i.test(n))
  );
}

/**
 * Resolves the canonical State / District / Region labels for a tree record,
 * keeping Forest Map and Registered Trees synchronized when field scans were
 * uploaded under a mismatched task area (e.g. Dehradun Silver Oak or Roorkee scans
 * recorded under Kashipur).
 */
export function resolveTreeLocationLabels(input: {
  tagId?: string;
  lat: number;
  lng: number;
  treeName?: string;
  species?: string;
  taskTitle?: string;
  areaNames?: string[];
  stateName?: string;
  districtName?: string;
  regionName?: string;
}): { stateName: string; districtName: string; regionName: string } {
  const tagId = String(input.tagId || "").trim();
  const stateName = String(input.stateName || "").trim();
  const districtName = String(input.districtName || "").trim();
  const regionName = String(input.regionName || "").trim();

  const isPinnedRoorkee = ROORKEE_PINNED_TAG_IDS.has(tagId);
  const inRoorkeeGps = isInRoorkeeZone(input.lat, input.lng);
  const inDehradunGps = isInDehradunZone(input.lat, input.lng);
  const isRoorkeeTask = isRoorkeeTaskOrArea(input.taskTitle, input.areaNames);
  const silverOak = isSilverOakTree(input.treeName, input.species);

  if (isPinnedRoorkee || inRoorkeeGps || isRoorkeeTask) {
    return {
      stateName: stateName || "Uttarakhand",
      districtName: "Haridwar",
      regionName: "Roorkee",
    };
  }

  if (silverOak || inDehradunGps) {
    const dehradunRegion = /dehradun/i.test(regionName) ? regionName : "Dehradun PCB";
    return {
      stateName: stateName || "Uttarakhand",
      districtName: "Dehradun",
      regionName: dehradunRegion,
    };
  }

  return { stateName, districtName, regionName };
}

