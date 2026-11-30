const deploymentBases = {
  "evanya.in": "https://evanya.in/backend",
  "staging.evanya.in": "https://staging.evanya.in/backend",
} as const;

const productionGateway = "https://hirectx.com/evanya";
const stagingGateway = "https://hirectx.com/evanya-dev";

export function validateApiBase(value: string | undefined, allowDevelopment = false) {
  if (
    value === productionGateway ||
    Object.values(deploymentBases).some((base) => base === value)
  ) {
    return value!;
  }
  if (allowDevelopment && value) {
    const url = new URL(value);
    if (
      value === stagingGateway ||
      (["http:", "https:"].includes(url.protocol) &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
        value === url.origin)
    ) {
      return value;
    }
  }
  throw new Error("Set VITE_API_BASE_URL to an approved EVANYA API base.");
}

export function apiBaseMatchesHost(base: string, hostname: string) {
  const expected = deploymentBases[hostname as keyof typeof deploymentBases];
  return typeof expected !== "string" || base === expected;
}

export function validateVercelApiBase(base: string, environment: string | undefined) {
  if (environment === "production" && base === deploymentBases["staging.evanya.in"]) {
    throw new Error("Vercel production requires a production EVANYA API base.");
  }
}
