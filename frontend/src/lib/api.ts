import axios from "axios";

export function getAuthToken(): string | null {
  return localStorage.getItem("authToken");
}

export function setAuthToken(token: string | null) {
  if (!token) localStorage.removeItem("authToken");
  else localStorage.setItem("authToken", token);
}

export const api = axios.create();

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

