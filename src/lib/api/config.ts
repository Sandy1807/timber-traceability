/**
 * Central API base URL for the Evanya backend (defaults to staging).
 */
const envBaseUrl =
  typeof import.meta !== "undefined" && import.meta.env
    ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
    : undefined;

export const API_BASE_URL = (envBaseUrl || "https://staging.evanya.in").replace(/\/+$/, "");

