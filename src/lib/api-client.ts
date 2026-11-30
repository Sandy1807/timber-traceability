import { apiBaseMatchesHost } from "./api-base";

// The Vite configuration validates this public build-time input.
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL;

if (typeof window !== "undefined" && !apiBaseMatchesHost(API_BASE_URL, window.location.hostname)) {
  throw new Error("EVANYA API base does not match the frontend hostname.");
}

export async function signInRequest(phone: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/api/auth/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone, password }),
    redirect: "error",
  });
  const data = await response.json().catch(() => null);
  if (
    !response.ok ||
    data?.success === false ||
    typeof data?.token !== "string" ||
    !data.token.trim()
  ) {
    throw new Error(typeof data?.message === "string" ? data.message : "Sign-in failed.");
  }
  return data;
}
