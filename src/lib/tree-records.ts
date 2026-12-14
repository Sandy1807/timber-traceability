import { API_BASE_URL } from "@/lib/api-client";

export interface FetchedTreeEntry {
  dedupeKey: string;
  record: any;
  stateId: string;
  stateName: string;
  districtId: string;
  districtName: string;
  regionId: string;
  regionIds: string[];
  districtIds: string[];
  areaName: string;
  areaNames: string[];
  taskTitle: string;
  identifiers: TreeIdentifiers;
}

export interface TreeIdentifiers {
  recordId?: string;
  aadharNumber?: string;
  uhid?: string;
  tagId?: string;
  epc?: string;
  displayId: string;
}

function nonEmpty(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const s = String(value).trim();
  return s.length > 0 ? s : undefined;
}

export function extractTreeIdentifiers(record: any): TreeIdentifiers {
  const recordId = nonEmpty(record?.id ?? record?._id ?? record?.treeId);
  const aadharNumber = nonEmpty(record?.aadharNumber ?? record?.adharNumber);
  const uhid = nonEmpty(
    record?.uhid ?? record?.uhidNumber ?? record?.treeUhid ?? record?.uin,
  );
  const tagId = nonEmpty(
    record?.tagId ??
      record?.tagNumber ??
      record?.rfidTag ??
      record?.rfid ??
      record?.transponderId ??
      record?.tag?.tagId ??
      record?.tag?.uhid ??
      record?.tag?.id,
  );
  const epc = nonEmpty(record?.epc ?? record?.uhfTag ?? record?.tag?.epc);
  const displayId =
    aadharNumber || uhid || tagId || epc || recordId || "UNKNOWN";

  return { recordId, aadharNumber, uhid, tagId, epc, displayId };
}

export function extractTreeCoords(record: any): { lat: number; lng: number } {
  const geo =
    Array.isArray(record?.gpsLocation?.coordinates) &&
    record.gpsLocation.coordinates.length >= 2
      ? record.gpsLocation.coordinates
      : Array.isArray(record?.location?.coordinates) &&
          record.location.coordinates.length >= 2
        ? record.location.coordinates
        : null;

  const geoLat = geo ? Number(geo[1]) : NaN;
  const geoLng = geo ? Number(geo[0]) : NaN;
  const hasValidGeo =
    Number.isFinite(geoLat) &&
    Number.isFinite(geoLng) &&
    (geoLat !== 0 || geoLng !== 0);

  const directLat = Number(record?.lat ?? record?.latitude ?? record?.gpsLat ?? 0);
  const directLng = Number(
    record?.lng ?? record?.lon ?? record?.longitude ?? record?.gpsLng ?? 0,
  );
  const hasValidDirect =
    Number.isFinite(directLat) &&
    Number.isFinite(directLng) &&
    (directLat !== 0 || directLng !== 0);

  const lat = hasValidGeo ? geoLat : hasValidDirect ? directLat : 0;
  const lng = hasValidGeo ? geoLng : hasValidDirect ? directLng : 0;

  return { lat, lng };
}

async function runInBatches<T, R>(
  items: T[],
  batchSize: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    const chunk = await Promise.all(slice.map(fn));
    results.push(...chunk);
  }
  return results;
}

function buildScanQueries(ids: TreeIdentifiers): string[] {
  const queries: string[] = [];
  const seen = new Set<string>();
  const add = (param: string, value?: string) => {
    if (!value) return;
    const q = `${param}=${encodeURIComponent(value)}`;
    if (!seen.has(q)) {
      seen.add(q);
      queries.push(q);
    }
  };

  if (ids.aadharNumber) {
    add("aadharNumber", ids.aadharNumber);
  }
  if (ids.uhid) {
    add("uhid", ids.uhid);
    add("aadharNumber", ids.uhid);
    add("tagId", ids.uhid);
  }
  if (ids.tagId) {
    add("tagId", ids.tagId);
    add("uhid", ids.tagId);
    add("aadharNumber", ids.tagId);
  }
  if (ids.epc) {
    add("epc", ids.epc);
    add("tagId", ids.epc);
    add("aadharNumber", ids.epc);
  }

  return queries;
}

async function resolveViaScanApi(
  ids: TreeIdentifiers,
  headers: Record<string, string>,
): Promise<any | null> {
  const queries = buildScanQueries(ids);
  for (const query of queries) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/trees/scan?${query}`, {
        method: "GET",
        headers,
      });
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      const tree = data?.data || data;
      const resolved = Array.isArray(tree) ? tree[0] : tree;
      if (resolved && typeof resolved === "object" && Object.keys(resolved).length > 0) {
        return resolved;
      }
    } catch {
      // Try next identifier query parameter
    }
  }
  return null;
}

function mergeTreeRecord(fallback: any, scanned: any | null): any {
  if (!scanned) return fallback;
  if (!fallback) return scanned;

  const scannedCoords = extractTreeCoords(scanned);
  const hasScannedCoords = scannedCoords.lat !== 0 || scannedCoords.lng !== 0;
  const scannedPhotos = Array.isArray(scanned.photos) && scanned.photos.length > 0;

  return {
    ...fallback,
    ...scanned,
    id: scanned.id ?? scanned._id ?? fallback.id ?? fallback._id,
    aadharNumber: scanned.aadharNumber ?? fallback.aadharNumber,
    uhid: scanned.uhid ?? fallback.uhid ?? scanned.uhidNumber ?? fallback.uhidNumber,
    tagId: scanned.tagId ?? fallback.tagId,
    epc: scanned.epc ?? fallback.epc,
    gpsLocation: hasScannedCoords ? scanned.gpsLocation : (fallback.gpsLocation ?? scanned.gpsLocation),
    lat: hasScannedCoords ? (scanned.lat ?? scanned.latitude) : (fallback.lat ?? fallback.latitude ?? scanned.lat),
    lng: hasScannedCoords ? (scanned.lng ?? scanned.longitude) : (fallback.lng ?? fallback.longitude ?? scanned.lng),
    latitude: hasScannedCoords ? (scanned.latitude ?? scanned.lat) : (fallback.latitude ?? fallback.lat ?? scanned.latitude),
    longitude: hasScannedCoords ? (scanned.longitude ?? scanned.lng) : (fallback.longitude ?? fallback.lng ?? scanned.longitude),
    photos: scannedPhotos ? scanned.photos : (fallback.photos ?? scanned.photos),
  };
}

/**
 * Fetches all synchronized tree records across `/api/admin/tasks`, task detail
 * endpoints (when list records are partial/truncated), `/api/admin/dashboard/uhf-feed`,
 * and `/api/trees/scan` (looking up by `aadharNumber`, `uhid`, `tagId`, or `epc`).
 */
export async function fetchAllTreeEntries(
  token: string,
): Promise<{ entries: FetchedTreeEntry[]; totalRecordsCount: number }> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const [tasksRes, uhfFeedRes] = await Promise.all([
    fetch(`${API_BASE_URL}/api/admin/tasks`, { method: "GET", headers }).catch(() => null),
    fetch(`${API_BASE_URL}/api/admin/dashboard/uhf-feed`, { method: "GET", headers }).catch(() => null),
  ]);

  const rawTasks: any[] = [];
  if (tasksRes?.ok) {
    const tasksData = await tasksRes.json().catch(() => null);
    const firstPage =
      tasksData?.tasks ||
      tasksData?.data ||
      (Array.isArray(tasksData) ? tasksData : []);
    if (Array.isArray(firstPage)) {
      rawTasks.push(...firstPage);
    }

    const totalPages = Number(
      tasksData?.pagination?.totalPages ??
        tasksData?.meta?.totalPages ??
        tasksData?.totalPages ??
        1,
    );
    if (Number.isFinite(totalPages) && totalPages > 1) {
      const pageNumbers = Array.from(
        { length: Math.min(totalPages - 1, 25) },
        (_, i) => i + 2,
      );
      const extraPages = await runInBatches(pageNumbers, 5, async (page) => {
        try {
          const res = await fetch(`${API_BASE_URL}/api/admin/tasks?page=${page}`, {
            method: "GET",
            headers,
          });
          if (!res.ok) return [];
          const json = await res.json().catch(() => null);
          const list = json?.tasks || json?.data || (Array.isArray(json) ? json : []);
          return Array.isArray(list) ? list : [];
        } catch {
          return [];
        }
      });
      for (const pageItems of extraPages) {
        rawTasks.push(...pageItems);
      }
    }
  }

  // Hydrate tasks whose inline treeRecords list is missing, potentially truncated,
  // or omits GPS coordinates so UHID / Tag ID records are never dropped.
  const hydratedTasks = await runInBatches(rawTasks, 8, async (task) => {
    const taskId = task?.id || task?._id;
    const inlineRecords = Array.isArray(task?.treeRecords) ? task.treeRecords : [];
    const expectedCount =
      typeof task?._count?.treeRecords === "number" ? task._count.treeRecords : 0;
    const needsDetail =
      Boolean(taskId) &&
      (!Array.isArray(task?.treeRecords) ||
        expectedCount > inlineRecords.length ||
        inlineRecords.length > 0);

    if (!needsDetail) return task;

    try {
      const detailRes = await fetch(
        `${API_BASE_URL}/api/admin/tasks/${encodeURIComponent(String(taskId))}`,
        { method: "GET", headers },
      );
      if (!detailRes.ok) return task;
      const detailJson = await detailRes.json().catch(() => null);
      const fullTask = detailJson?.data || detailJson;
      if (fullTask && Array.isArray(fullTask.treeRecords)) {
        return {
          ...task,
          ...fullTask,
          area: fullTask.area ?? task.area,
          assignmentAreaId: fullTask.assignmentAreaId ?? task.assignmentAreaId,
          districtId: fullTask.districtId ?? task.districtId,
        };
      }
    } catch {
      // Keep original task payload if detail request fails
    }
    return task;
  });

  const collectStrings = (...vals: unknown[]): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const v of vals) {
      const s = nonEmpty(v);
      if (s && !seen.has(s)) {
        seen.add(s);
        out.push(s);
      }
    }
    return out;
  };

  const recordMetaMap = new Map<
    string,
    {
      ids: TreeIdentifiers;
      stateId: string;
      stateName: string;
      districtId: string;
      districtName: string;
      regionId: string;
      regionIds: string[];
      districtIds: string[];
      areaName: string;
      areaNames: string[];
      taskTitle: string;
      fallbackRecord: any;
    }
  >();
  const secondaryKeyToPrimary = new Map<string, string>();

  const registerRecord = (
    record: any,
    regionId: string,
    areaName: string,
    fallbackKey: string,
    extraRegionIds: string[] = [],
    extraDistrictIds: string[] = [],
    extraAreaNames: string[] = [],
    taskTitle = "",
    extraStateId = "",
    extraStateName = "",
    extraDistrictName = "",
  ) => {
    if (!record || typeof record !== "object") return;
    const ids = extractTreeIdentifiers(record);
    const candidateKeys = [
      ids.recordId ? `id:${ids.recordId}` : null,
      ids.aadharNumber ? `aadhar:${ids.aadharNumber}` : null,
      ids.uhid ? `uhid:${ids.uhid}` : null,
      ids.tagId ? `tag:${ids.tagId}` : null,
      ids.epc ? `epc:${ids.epc}` : null,
    ].filter(Boolean) as string[];

    let primaryKey = candidateKeys.find((k) => secondaryKeyToPrimary.has(k));
    if (primaryKey) {
      primaryKey = secondaryKeyToPrimary.get(primaryKey)!;
    } else {
      primaryKey = candidateKeys[0] || fallbackKey;
    }

    for (const k of candidateKeys) {
      secondaryKeyToPrimary.set(k, primaryKey);
    }

    const regionIds = collectStrings(
      regionId,
      record?.area?.id,
      record?.assignmentAreaId,
      record?.areaId,
      record?.task?.area?.id,
      record?.task?.assignmentAreaId,
      ...extraRegionIds,
    );
    const districtIds = collectStrings(
      record?.districtId,
      record?.area?.districtId,
      record?.district?.id,
      record?.task?.districtId,
      ...extraDistrictIds,
    );
    const areaNames = collectStrings(
      areaName,
      record?.area?.name,
      record?.task?.area?.name,
      ...extraAreaNames,
    );

    const stateId =
      nonEmpty(
        record?.stateId ??
          record?.area?.stateId ??
          record?.area?.state?.id ??
          record?.state?.id ??
          record?.district?.stateId ??
          record?.task?.stateId ??
          extraStateId,
      ) || "";
    const stateName =
      nonEmpty(
        record?.state?.name ??
          record?.area?.state?.name ??
          record?.stateName ??
          record?.task?.state?.name ??
          record?.task?.area?.state?.name ??
          extraStateName,
      ) || "";
    const districtId =
      nonEmpty(
        record?.districtId ??
          record?.area?.districtId ??
          record?.area?.district?.id ??
          record?.district?.id ??
          record?.task?.districtId ??
          extraDistrictIds[0],
      ) || "";
    const districtName =
      nonEmpty(
        record?.district?.name ??
          record?.area?.district?.name ??
          record?.districtName ??
          record?.task?.district?.name ??
          record?.task?.area?.district?.name ??
          extraDistrictName,
      ) || "";

    const existing = recordMetaMap.get(primaryKey);
    if (!existing) {
      recordMetaMap.set(primaryKey, {
        ids,
        stateId,
        stateName,
        districtId,
        districtName,
        regionId: regionId || regionIds[0] || "",
        regionIds,
        districtIds,
        areaName: areaName || areaNames[0] || "",
        areaNames,
        taskTitle,
        fallbackRecord: record,
      });
    } else {
      recordMetaMap.set(primaryKey, {
        ids: extractTreeIdentifiers({ ...existing.fallbackRecord, ...record }),
        stateId: existing.stateId || stateId,
        stateName: existing.stateName || stateName,
        districtId: existing.districtId || districtId,
        districtName: existing.districtName || districtName,
        regionId: existing.regionId || regionId || regionIds[0] || "",
        regionIds: collectStrings(...existing.regionIds, ...regionIds),
        districtIds: collectStrings(...existing.districtIds, ...districtIds),
        areaName: existing.areaName || areaName || areaNames[0] || "",
        areaNames: collectStrings(...existing.areaNames, ...areaNames),
        taskTitle: existing.taskTitle || taskTitle,
        fallbackRecord: mergeTreeRecord(existing.fallbackRecord, record),
      });
    }
  };

  hydratedTasks.forEach((task: any, tIdx: number) => {
    const taskRegion = task?.area?.id || task?.assignmentAreaId || "";
    const areaName = task?.area?.name || task?.region || "";
    const taskStateId =
      nonEmpty(
        task?.stateId ??
          task?.state?.id ??
          task?.area?.stateId ??
          task?.area?.state?.id ??
          task?.district?.stateId,
      ) || "";
    const taskStateName =
      nonEmpty(task?.state?.name ?? task?.area?.state?.name ?? task?.stateName) || "";
    const taskDistrictName =
      nonEmpty(
        task?.district?.name ?? task?.area?.district?.name ?? task?.districtName,
      ) || "";
    const taskRegionIds = collectStrings(
      task?.area?.id,
      task?.assignmentAreaId,
      task?.areaId,
    );
    const taskDistrictIds = collectStrings(
      task?.districtId,
      task?.area?.districtId,
      task?.area?.district?.id,
      task?.district?.id,
    );
    const taskAreaNames = collectStrings(task?.area?.name, task?.region);
    const taskTitle = nonEmpty(task?.title) || "";
    if (Array.isArray(task?.treeRecords)) {
      task.treeRecords.forEach((record: any, idx: number) => {
        registerRecord(
          record,
          taskRegion,
          areaName,
          `task-${task?.id || tIdx}-${idx}`,
          taskRegionIds,
          taskDistrictIds,
          taskAreaNames,
          taskTitle,
          taskStateId,
          taskStateName,
          taskDistrictName,
        );
      });
    }
  });

  const uhfExtraCandidates: { ids: TreeIdentifiers; regionId: string; areaName: string }[] = [];

  if (uhfFeedRes?.ok) {
    const uhfJson = await uhfFeedRes.json().catch(() => null);
    const uhfList = Array.isArray(uhfJson)
      ? uhfJson
      : Array.isArray(uhfJson?.data)
        ? uhfJson.data
        : [];
    uhfList.forEach((item: any) => {
      const normalized =
        typeof item?.tag === "string" && !item?.tagId
          ? { ...item, tagId: item.tag }
          : item;
      const ids = extractTreeIdentifiers(normalized);
      const alreadyKnown = [
        ids.aadharNumber ? `aadhar:${ids.aadharNumber}` : null,
        ids.uhid ? `uhid:${ids.uhid}` : null,
        ids.tagId ? `tag:${ids.tagId}` : null,
        ids.epc ? `epc:${ids.epc}` : null,
      ].some((k) => Boolean(k && secondaryKeyToPrimary.has(k)));

      if (!alreadyKnown && (ids.aadharNumber || ids.uhid || ids.tagId || ids.epc)) {
        uhfExtraCandidates.push({
          ids,
          regionId: item?.area?.id || item?.assignmentAreaId || item?.districtId || "",
          areaName: item?.area?.name || item?.location || "",
        });
      }
    });
  }

  if (uhfExtraCandidates.length > 0) {
    const resolvedExtras = await runInBatches(uhfExtraCandidates, 8, async (cand) => {
      const scanned = await resolveViaScanApi(cand.ids, headers);
      return scanned ? { scanned, cand } : null;
    });
    resolvedExtras.forEach((res, idx) => {
      if (!res) return;
      registerRecord(
        res.scanned,
        res.cand.regionId,
        res.cand.areaName,
        `uhf-extra-${idx}`,
      );
    });
  }

  const totalRecordsCount = recordMetaMap.size;

  const entries = await runInBatches(
    Array.from(recordMetaMap.entries()),
    8,
    async ([dedupeKey, meta]) => {
      const inlineCoords = extractTreeCoords(meta.fallbackRecord);
      const hasInlineCoords = inlineCoords.lat !== 0 || inlineCoords.lng !== 0;
      const hasInlinePhotos =
        Array.isArray(meta.fallbackRecord?.photos) &&
        meta.fallbackRecord.photos.length > 0;

      // Avoid extra scan request only if inline record already has full GPS + photos,
      // otherwise query /api/trees/scan by aadharNumber / uhid / tagId / epc.
      const scanned =
        hasInlineCoords && hasInlinePhotos
          ? null
          : await resolveViaScanApi(meta.ids, headers);

      const merged = mergeTreeRecord(meta.fallbackRecord, scanned);
      const regionIds = collectStrings(
        merged?.area?.id,
        merged?.assignmentAreaId,
        merged?.areaId,
        ...meta.regionIds,
      );
      const districtIds = collectStrings(
        merged?.districtId,
        merged?.area?.districtId,
        merged?.district?.id,
        ...meta.districtIds,
      );
      const areaNames = collectStrings(merged?.area?.name, ...meta.areaNames);
      const stateId =
        nonEmpty(
          merged?.stateId ??
            merged?.state?.id ??
            merged?.area?.stateId ??
            merged?.area?.state?.id ??
            meta.stateId,
        ) || "";
      const stateName =
        nonEmpty(
          merged?.state?.name ??
            merged?.area?.state?.name ??
            merged?.stateName ??
            meta.stateName,
        ) || "";
      const districtId =
        nonEmpty(
          merged?.districtId ??
            merged?.district?.id ??
            merged?.area?.districtId ??
            merged?.area?.district?.id ??
            meta.districtId ??
            districtIds[0],
        ) || "";
      const districtName =
        nonEmpty(
          merged?.district?.name ??
            merged?.area?.district?.name ??
            merged?.districtName ??
            meta.districtName,
        ) || "";
      return {
        dedupeKey,
        record: merged,
        stateId,
        stateName,
        districtId,
        districtName,
        regionId: merged?.area?.id || merged?.assignmentAreaId || meta.regionId || regionIds[0] || "",
        regionIds,
        districtIds,
        areaName: merged?.area?.name || meta.areaName || areaNames[0] || "",
        areaNames,
        taskTitle: meta.taskTitle,
        identifiers: extractTreeIdentifiers(merged),
      };
    },
  );

  return { entries, totalRecordsCount };
}
