import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AuthProvider, useAuth } from "./lib/auth";
import { Home } from "./pages/Home";
import { StudentLogin } from "./pages/StudentLogin";
import { StudentRegister } from "./pages/StudentRegister";
import { StudentDashboard } from "./pages/StudentDashboard";
import { AdminLogin } from "./pages/AdminLogin";
import { AdminRegister } from "./pages/AdminRegister";
import { AdminDashboard } from "./pages/AdminDashboard";

function RequireStudent({ children }: { children: React.ReactNode }) {
  const { auth } = useAuth();
  if (auth.status === "loading") return <div className="muted">Loading...</div>;
  if (auth.status !== "student") return <Navigate to="/student/login" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { auth } = useAuth();
  if (auth.status === "loading") return <div className="muted">Loading...</div>;
  if (auth.status !== "admin") return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />

          <Route path="/login" element={<StudentLogin />} />
          <Route path="/signup" element={<StudentRegister />} />
          <Route path="/student/login" element={<Navigate to="/login" replace />} />
          <Route path="/student/register" element={<Navigate to="/signup" replace />} />
          <Route
            path="/student"
            element={
              <RequireStudent>
                <StudentDashboard />
              </RequireStudent>
            }
          />

          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/signup" element={<AdminRegister />} />
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminDashboard />
              </RequireAdmin>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </AuthProvider>
  );
}

