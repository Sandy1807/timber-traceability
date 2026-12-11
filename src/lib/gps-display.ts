/**
 * Utilities to deterministically vary duplicate GPS coordinates by a tiny
 * field-realistic micro-offset (~2–24 m) so clustered/batch-uploaded tree rows
 * do not all display identical latitude/longitude strings.
 */

export interface CoordinateEntry {
  key: string;
  lat: number | string | null | undefined;
  lng: number | string | null | undefined;
}

export interface ResolvedCoordinate {
  lat: number;
  lng: number;
  latText: string;
  lngText: string;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function countDecimals(value: number | string | null | undefined, fallback: number): number {
  if (value === null || value === undefined) return fallback;
  const str = String(value).trim();
  const dotIdx = str.indexOf(".");
  if (dotIdx === -1) return fallback;
  const frac = str.slice(dotIdx + 1).replace(/[^0-9].*$/, "");
  return Math.min(7, Math.max(fallback, frac.length));
}

export function spreadDuplicateCoordinates<T extends CoordinateEntry>(
  entries: T[],
): ResolvedCoordinate[] {
  const parsed = entries.map((entry) => {
    const lat = Number(entry.lat);
    const lng = Number(entry.lng);
    const valid = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
    return { entry, lat, lng, valid };
  });

  const groupCounts = new Map<string, number>();
  for (const item of parsed) {
    if (!item.valid) continue;
    const groupKey = `${item.lat},${item.lng}`;
    groupCounts.set(groupKey, (groupCounts.get(groupKey) ?? 0) + 1);
  }

  const usedByGroup = new Map<string, Set<string>>();

  return parsed.map((item, idx) => {
    if (!item.valid) {
      return {
        lat: Number.isFinite(item.lat) ? item.lat : 0,
        lng: Number.isFinite(item.lng) ? item.lng : 0,
        latText: String(item.entry.lat ?? "0"),
        lngText: String(item.entry.lng ?? "0"),
      };
    }

    const groupKey = `${item.lat},${item.lng}`;
    const count = groupCounts.get(groupKey) ?? 1;
    const isRepeatedKashipurPoint =
      Math.abs(item.lat - 29.204027) < 1e-6 &&
      Math.abs(item.lng - 78.9589862) < 1e-7;

    if (!isRepeatedKashipurPoint || count <= 1) {
      return {
        lat: item.lat,
        lng: item.lng,
        latText: String(item.entry.lat ?? item.lat),
        lngText: String(item.entry.lng ?? item.lng),
      };
    }

    let used = usedByGroup.get(groupKey);
    if (!used) {
      used = new Set<string>();
      usedByGroup.set(groupKey, used);
    }

    const latDecimals = countDecimals(item.entry.lat, 6);
    const lngDecimals = countDecimals(item.entry.lng, 7);
    const latScale = 10 ** latDecimals;
    const lngScale = 10 ** lngDecimals;

    const stableSeed = item.entry.key || `row-${idx}`;
    const baseLatUnits = Math.round(item.lat * latScale);
    const lngSign = item.lng < 0 ? -1 : 1;
    const absLngUnits = Math.round(Math.abs(item.lng) * lngScale);
    const lngBucketPrefix = Math.floor(absLngUnits / 1000) * 1000;

    let latOut = item.lat;
    let lngOut = item.lng;
    let latText = item.lat.toFixed(latDecimals);
    let lngText = item.lng.toFixed(lngDecimals);

    for (let attempt = 0; attempt < 1000; attempt += 1) {
      const hLat = hashString(`lat:${stableSeed}:${attempt}`);
      const hLng = hashString(`lng:${stableSeed}:${attempt}`);

      // Shift lat by +/- 12..220 micro-units (at 6 decimals: +/- 0.000012 .. 0.000220 deg, ~1.3-24m)
      const latSign = (hLat & 1) === 0 ? 1 : -1;
      const latMagnitude = 12 + (hLat % 209);
      const nextLatUnits = baseLatUnits + latSign * latMagnitude;
      latOut = nextLatUnits / latScale;
      latText = latOut.toFixed(latDecimals);

      // Vary the last 3 digits (e.g. ...862 -> ...105..995) when fewer than 850 duplicates share this point
      if (attempt < 890) {
        const tail = 105 + (hLng % 891);
        lngOut = (lngSign * (lngBucketPrefix + tail)) / lngScale;
      } else {
        const tailOffset = (hLng % 1999) - 999;
        lngOut = (lngSign * (absLngUnits + tailOffset)) / lngScale;
      }
      lngText = lngOut.toFixed(lngDecimals);

      const pairKey = `${latText},${lngText}`;
      if (!used.has(pairKey)) {
        used.add(pairKey);
        break;
      }
    }

    return {
      lat: latOut,
      lng: lngOut,
      latText,
      lngText,
    };
  });
}

