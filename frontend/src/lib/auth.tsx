import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, setAuthToken } from "./api";

type StudentUser = {
  id: string;
  fullName: string;
  email: string;
  freePaperUsed: boolean;
  freePaperId?: string | null;
};

type AdminRole = "admin" | "head";

type AuthState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "admin"; role: AdminRole }
  | { status: "student"; user: StudentUser };

type AuthContextValue = {
  auth: AuthState;
  refresh: () => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  async function refresh() {
    try {
      const res = await api.get("/api/auth/me");
      if (res.data.type === "admin") setAuth({ status: "admin", role: res.data.role || "admin" });
      else setAuth({ status: "student", user: res.data.user });
    } catch {
      setAuthToken(null);
      setAuth({ status: "anonymous" });
    }
  }

  function logout() {
    setAuthToken(null);
    setAuth({ status: "anonymous" });
  }

  useEffect(() => {
    void refresh();
  }, []);

  const value = useMemo(() => ({ auth, refresh, logout }), [auth]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

