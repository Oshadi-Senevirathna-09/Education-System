import axios from "axios";

export function getAuthToken(): string | null {
  return localStorage.getItem("authToken");
}

export function setAuthToken(token: string | null) {
  if (!token) localStorage.removeItem("authToken");
  else localStorage.setItem("authToken", token);
}

/** Use VITE_API_URL (e.g. http://localhost:4000) when the UI is not served with a dev proxy. */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
});

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Pull a readable message from an axios error (for dashboards). */
export function axiosErrorMessage(err: unknown): string {
  if (!axios.isAxiosError(err)) return err instanceof Error ? err.message : "Request failed";
  if (err.code === "ERR_NETWORK") {
    return "Cannot reach the API. Is the server running, and is VITE_API_URL set if you are not using the Vite proxy?";
  }
  const d = err.response?.data;
  if (d && typeof d === "object" && "error" in d && typeof (d as { error: string }).error === "string") {
    return (d as { error: string }).error;
  }
  if (typeof d === "string" && d.trim()) return d.slice(0, 200);
  if (err.response?.status === 401) return "Session expired or not logged in. Please sign in again.";
  if (err.response?.status === 403) return "You do not have access to this resource.";
  if (err.response?.status === 500) return "Server error. Check the API terminal and that database migrations are applied.";
  return err.message || "Request failed";
}

