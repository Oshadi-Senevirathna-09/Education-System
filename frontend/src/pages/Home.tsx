import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";

export function Home() {
  const { auth } = useAuth();

  return (
    <div className="stack">
      <h1>ICT Revision Papers (O/L & A/L)</h1>
      <p className="muted">
        Upload papers unit-wise as admin. Students submit scanned answers. Admin marks and re-uploads corrected files.
      </p>

      {auth.status === "student" && (
        <div className="card">
          <div className="row between">
            <div>
              <div className="title">Welcome, {auth.user.fullName}</div>
              <div className="muted">{auth.user.email}</div>
            </div>
            <Link className="btn" to="/student">
              Go to dashboard
            </Link>
          </div>
          <div className="muted small">
            First paper free: {auth.user.freePaperUsed ? "already used" : "available"}
          </div>
        </div>
      )}

      {auth.status === "admin" && (
        <div className="card">
          <div className="row between">
            <div className="title">Admin mode</div>
            <Link className="btn" to="/admin">
              Open admin dashboard
            </Link>
          </div>
        </div>
      )}

      {auth.status === "anonymous" && (
        <div className="grid2">
          <div className="card">
            <div className="title">Portal Access</div>
            <p className="muted small">Use one login for both students and admin. New students can sign up first.</p>
            <div className="row">
              <Link className="btn" to="/login">
                Login
              </Link>
              <Link className="btn secondary" to="/signup">
                Sign up
              </Link>
            </div>
          </div>

          <div className="card">
            <div className="title">Admin</div>
            <p className="muted small">Admins can sign in or create a new admin account.</p>
            <div className="row">
              <Link className="btn" to="/admin/login">
                Admin login
              </Link>
              <Link className="btn secondary" to="/admin/signup">
                Admin sign up
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

