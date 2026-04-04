import { type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import appLogo from "../assets/logo1.png";

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const isAuthShell =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/admin/login" ||
    pathname === "/admin/signup";
  const isStudentDash = pathname === "/student";
  const isAdminShell = pathname === "/admin";

  const isPortalDash = isStudentDash || isAdminShell;

  const mainClass = isHome
    ? "landMain"
    : isAuthShell
      ? "mainAuth"
      : isPortalDash
        ? "stuDashMainOuter"
        : "container";

  return (
    <div
      className={`app${isHome ? " appHome" : ""}${isAuthShell ? " appAuthShell" : ""}${isPortalDash ? " appPortalDash" : ""}`}
    >

      {isAuthShell && (
        <header className="authShellTopbar">
          <Link to="/" className="authShellTopbarBrand">
            <img src={appLogo} alt="" className="authShellTopbarLogo" />
            <span>Revision Portal</span>
          </Link>
          <nav className="authShellTopbarNav">
            <Link to="/">Home</Link>
          </nav>
        </header>
      )}

      <main className={mainClass}>{children}</main>
    </div>
  );
}

