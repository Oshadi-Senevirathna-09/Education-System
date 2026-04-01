import { type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";

export function Layout({ children }: { children: ReactNode }) {
  const { auth, logout } = useAuth();

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          Revision Portal
        </Link>
        <nav className="nav">
          {auth.status === "student" && <Link to="/student">Dashboard</Link>}
          {auth.status === "admin" && <Link to="/admin">Admin</Link>}
          {(auth.status === "student" || auth.status === "admin") && (
            <button className="linkBtn" onClick={logout}>
              Logout
            </button>
          )}
        </nav>
      </header>

      <main className="container">{children}</main>
    </div>
  );
}

