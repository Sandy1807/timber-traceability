import { API_BASE_URL } from "@/lib/api-client";

export interface LocationState {
  id: string;
  name: string;
  code: string;
  lgdCode: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LocationDistrict {
  id: string;
  name: string;
  code: string;
  lgdCode: string;
  stateId: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LocationAssignmentArea {
  id: string;
  name: string;
  type: string;
  code?: string;
  stateId: string;
  districtId: string;
  parentId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface StatePayload {
  name: string;
  code: string;
  lgdCode: string;
  isActive: boolean;
}

export interface DistrictPayload {
  name: string;
  stateId: string;
  code: string;
  lgdCode: string;
  isActive: boolean;
}

export interface AssignmentAreaPayload {
  name: string;
  type: string;
  stateId: string;
  districtId: string;
  parentId?: string | null;
  code: string;
}

export type HierarchyStateInput =
  | { id: string }
  | {
      name: string;
      code?: string;
      lgdCode?: string;
    };

export type HierarchyDistrictInput =
  | { id: string }
  | {
      name: string;
      code?: string;
      lgdCode?: string;
    };

export interface HierarchyPayload {
  state: HierarchyStateInput;
  district: HierarchyDistrictInput;
  area: {
    name: string;
    type: string;
    code?: string;
    parentId?: string | null;
  };
}

export function getAdminAuthToken(): string {
  if (typeof window === "undefined") return "";
  try {
    const sessionToken = JSON.parse(localStorage.getItem("tts.session") || "{}")?.token;
    if (sessionToken) return sessionToken;
  } catch { }
  return localStorage.getItem("adminToken") || localStorage.getItem("token") || "";
}

function adminHeaders(extra?: Record<string, string>, includeJsonContentType = false): HeadersInit {
  const token = getAdminAuthToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(includeJsonContentType ? { "Content-Type": "application/json" } : {}),
    ...extra,
  };
}

async function parseResponse<T>(res: Response, fallbackMsg: string): Promise<T> {
  const text = await res.text().catch(() => "");
  let json: any = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  if (!res.ok || json?.success === false) {
    const detailsText = Array.isArray(json?.details)
      ? json.details
          .map((d: any) => (d?.path ? `${d.path}: ${d.message}` : d?.message))
          .filter(Boolean)
          .join(" | ")
      : "";
    const baseMsg =
      (typeof json?.message === "string" && json.message) ||
      (typeof json?.error === "string" && json.error) ||
      (text && text.length < 180 && !text.trim().startsWith("<") ? text.trim() : "") ||
      `${fallbackMsg} (HTTP ${res.status})`;
    throw new Error(detailsText ? `${baseMsg} — ${detailsText}` : baseMsg);
  }
  return (json ?? {}) as T;
}

function unwrapList<T>(json: any): T[] {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.items)) return json.items;
  return [];
}

function unwrapItem<T>(json: any): T {
  return (json?.data ?? json) as T;
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `hier-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// 1. State Master (Admin)
export async function listAdminStates(): Promise<LocationState[]> {
  const res = await fetch(`${API_BASE_URL}/api/admin/states`, { headers: adminHeaders() });
  const json = await parseResponse<any>(res, "Failed to load states");
  return unwrapList<LocationState>(json);
}

export async function getAdminState(id: string): Promise<LocationState> {
  const res = await fetch(`${API_BASE_URL}/api/admin/states/${encodeURIComponent(id)}`, {
    headers: adminHeaders(),
  });
  const json = await parseResponse<any>(res, "Failed to load state details");
  return unwrapItem<LocationState>(json);
}

export async function createAdminState(payload: StatePayload): Promise<LocationState> {
  const res = await fetch(`${API_BASE_URL}/api/admin/states`, {
    method: "POST",
    headers: adminHeaders(undefined, true),
    body: JSON.stringify(payload),
  });
  const json = await parseResponse<any>(res, "Failed to create state");
  return unwrapItem<LocationState>(json);
}

export async function updateAdminState(id: string, payload: Partial<StatePayload>): Promise<LocationState> {
  const res = await fetch(`${API_BASE_URL}/api/admin/states/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: adminHeaders(undefined, true),
    body: JSON.stringify(payload),
  });
  const json = await parseResponse<any>(res, "Failed to update state");
  return unwrapItem<LocationState>(json);
}

export async function deleteAdminState(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/admin/states/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: adminHeaders(),
  });
  await parseResponse<any>(res, "Failed to delete state");
}

// 2. District Master (Admin)
export async function listAdminDistricts(): Promise<LocationDistrict[]> {
  const res = await fetch(`${API_BASE_URL}/api/admin/districts`, { headers: adminHeaders() });
  const json = await parseResponse<any>(res, "Failed to load districts");
  return unwrapList<LocationDistrict>(json);
}

export async function getAdminDistrict(id: string): Promise<LocationDistrict> {
  const res = await fetch(`${API_BASE_URL}/api/admin/districts/${encodeURIComponent(id)}`, {
    headers: adminHeaders(),
  });
  const json = await parseResponse<any>(res, "Failed to load district details");
  return unwrapItem<LocationDistrict>(json);
}

export async function createAdminDistrict(payload: DistrictPayload): Promise<LocationDistrict> {
  const res = await fetch(`${API_BASE_URL}/api/admin/districts`, {
    method: "POST",
    headers: adminHeaders(undefined, true),
    body: JSON.stringify(payload),
  });
  const json = await parseResponse<any>(res, "Failed to create district");
  return unwrapItem<LocationDistrict>(json);
}

export async function updateAdminDistrict(id: string, payload: Partial<DistrictPayload>): Promise<LocationDistrict> {
  const res = await fetch(`${API_BASE_URL}/api/admin/districts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: adminHeaders(undefined, true),
    body: JSON.stringify(payload),
  });
  const json = await parseResponse<any>(res, "Failed to update district");
  return unwrapItem<LocationDistrict>(json);
}

export async function deleteAdminDistrict(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/admin/districts/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: adminHeaders(),
  });
  await parseResponse<any>(res, "Failed to delete district");
}

// 3. Assignment Area Master (Admin)
export async function listAdminAssignmentAreas(): Promise<LocationAssignmentArea[]> {
  const res = await fetch(`${API_BASE_URL}/api/admin/assignment-areas`, { headers: adminHeaders() });
  const json = await parseResponse<any>(res, "Failed to load assignment areas");
  return unwrapList<LocationAssignmentArea>(json);
}

export async function getAdminAssignmentArea(id: string): Promise<LocationAssignmentArea> {
  const res = await fetch(`${API_BASE_URL}/api/admin/assignment-areas/${encodeURIComponent(id)}`, {
    headers: adminHeaders(),
  });
  const json = await parseResponse<any>(res, "Failed to load assignment area details");
  return unwrapItem<LocationAssignmentArea>(json);
}

export async function createAdminAssignmentArea(payload: AssignmentAreaPayload): Promise<LocationAssignmentArea> {
  const res = await fetch(`${API_BASE_URL}/api/admin/assignment-areas`, {
    method: "POST",
    headers: adminHeaders(undefined, true),
    body: JSON.stringify(payload),
  });
  const json = await parseResponse<any>(res, "Failed to create assignment area");
  return unwrapItem<LocationAssignmentArea>(json);
}

export async function updateAdminAssignmentArea(
  id: string,
  payload: Partial<AssignmentAreaPayload>,
): Promise<LocationAssignmentArea> {
  const res = await fetch(`${API_BASE_URL}/api/admin/assignment-areas/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: adminHeaders(undefined, true),
    body: JSON.stringify(payload),
  });
  const json = await parseResponse<any>(res, "Failed to update assignment area");
  return unwrapItem<LocationAssignmentArea>(json);
}

export async function deleteAdminAssignmentArea(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/admin/assignment-areas/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: adminHeaders(),
  });
  await parseResponse<any>(res, "Failed to delete assignment area");
}

// 4. Dependent Dropdown APIs (Public — no auth required)
export function resolveAuthorityTypeForArea(areaType?: string, fallback = "FOREST_DEPARTMENT"): string {
  const upper = String(areaType || "").toUpperCase();
  if (!upper) return fallback;
  if (upper === "PCB" || upper.startsWith("PCB_")) return "PCB";
  if (upper === "GRAM_PANCHAYAT") return "GRAM_PANCHAYAT";
  if (upper === "VAN_PANCHAYAT") return "VAN_PANCHAYAT";
  if (upper.startsWith("FOREST")) return "FOREST_DEPARTMENT";
  return fallback;
}

export async function fetchDropdownStates(): Promise<LocationState[]> {
  const res = await fetch(`${API_BASE_URL}/api/locations/states`);
  const json = await parseResponse<any>(res, "Failed to load states dropdown");
  return unwrapList<LocationState>(json);
}

export async function fetchDropdownDistricts(stateId: string): Promise<LocationDistrict[]> {
  if (!stateId) return [];
  const res = await fetch(`${API_BASE_URL}/api/locations/districts?stateId=${encodeURIComponent(stateId)}`);
  const json = await parseResponse<any>(res, "Failed to load districts dropdown");
  return unwrapList<LocationDistrict>(json);
}

export async function fetchDropdownAssignmentAreas(
  stateId: string,
  districtId: string,
): Promise<LocationAssignmentArea[]> {
  if (!stateId || !districtId) return [];
  const params = new URLSearchParams({ stateId, districtId });
  const res = await fetch(`${API_BASE_URL}/api/locations/assignment-areas?${params.toString()}`);
  const json = await parseResponse<any>(res, "Failed to load assignment areas dropdown");
  return unwrapList<LocationAssignmentArea>(json);
}

// 5. Save Hierarchy (Admin + Idempotency-Key)
export async function saveLocationHierarchy(payload: HierarchyPayload, idempotencyKey?: string) {
  const key = idempotencyKey || createIdempotencyKey();
  const res = await fetch(`${API_BASE_URL}/api/admin/locations/hierarchy`, {
    method: "POST",
    headers: adminHeaders({ "Idempotency-Key": key }, true),
    body: JSON.stringify(payload),
  });
  return parseResponse<any>(res, "Failed to save location hierarchy");
}

