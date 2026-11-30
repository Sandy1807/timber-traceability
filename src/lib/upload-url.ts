type Photo = string | { url?: string; uri?: string; fileName?: string } | null | undefined;

export function resolveUploadUrl(photo: Photo, apiBase: string): string | undefined {
  const base = new URL(apiBase);
  const isStaging = base.hostname === "staging.evanya.in" || base.pathname === "/evanya-dev";
  const legacyPrefix = isStaging ? "/evanya-dev" : "/evanya";
  const uploadPrefix = `${base.pathname.replace(/\/$/, "")}/uploads/`;
  const fields = typeof photo === "string" ? { url: photo } : photo;

  for (const value of [fields?.url, fields?.uri]) {
    if (typeof value !== "string" || !value.trim()) continue;
    const raw = value.trim();
    if (/^[/\\]{2}/.test(raw) || raw.includes("\\")) continue;

    let url: URL;
    try {
      url = new URL(raw, base.origin);
    } catch {
      continue;
    }
    const onFrontend = url.origin === base.origin;
    const onGateway =
      ["http:", "https:"].includes(url.protocol) && url.hostname === "hirectx.com" && !url.port;
    if (url.username || url.password || (!onFrontend && !onGateway)) continue;

    const prefix = [uploadPrefix, `${legacyPrefix}/uploads/`, "/uploads/"].find((candidate) =>
      url.pathname.startsWith(candidate),
    );
    if (!prefix || (!onFrontend && prefix !== `${legacyPrefix}/uploads/`)) continue;
    const path = url.pathname.slice(prefix.length);
    if (path && !/%(?:2f|5c|00|25)/i.test(path)) {
      return `${apiBase}/uploads/${path}${url.search}`;
    }
  }

  const filename = fields?.fileName || (typeof photo === "string" ? photo : undefined);
  if (
    typeof filename === "string" &&
    /^[^/\\:?#%]+$/.test(filename) &&
    filename !== "." &&
    filename !== ".."
  ) {
    return `${apiBase}/uploads/${encodeURIComponent(filename)}`;
  }
}
