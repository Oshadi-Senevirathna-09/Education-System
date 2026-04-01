import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import adminCardImage from "../assets/t01.jpg";
import appLogo from "../assets/logo1.png";

export function AdminRegister() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await api.post("/api/auth/admin/register", {
        fullName,
        email,
        username,
        password,
      });
      setSuccess("Admin account created. Please wait for head admin approval.");
    } catch (err: any) {
      setError(err?.response?.data?.error || "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="authShell">
      <div className="authCard">
        <div className="authLeft">
          <img src={appLogo} alt="logo" className="authLogo" />
          <h1 className="authTitle">Create Admin Account</h1>
          <p className="authSubtitle">Register a new admin to access management features</p>

          <form onSubmit={submit}>
            <div className="authInputGroup">
              <label>Full name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Admin full name"
                required
              />
            </div>
            <div className="authInputGroup">
              <label>Email</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                placeholder="admin@example.com"
                required
              />
            </div>
            <div className="authInputGroup">
              <label>Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin_username"
                required
              />
            </div>
            <div className="authInputGroup">
              <label>Password</label>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                placeholder="••••••••"
                required
              />
            </div>
            {success && <div className="notice">{success}</div>}
            {error && <div className="error">{error}</div>}
            <button className="authPrimaryBtn" disabled={busy}>
              {busy ? "Creating..." : "Create admin account"}
            </button>
          </form>

          <p className="authSwitchText">
            Already have an admin account? <Link to="/admin/login">Sign in</Link>
          </p>
        </div>

        <div className="authRight">
          <div className="authIllustrationContainer">
            <div className="authHexImageWrap">
              <img src={adminCardImage} className="authCharacterImg" alt="Admin illustration" />
            </div>
            <div className="authHexOverlay" />
            <div className="authFloatingShape authShapeTop">▲</div>
            <div className="authFloatingShape authShapeBottom">▲</div>
          </div>
          <h2>Admin Access Setup</h2>
          <p>Create admin credentials securely and start managing the portal instantly.</p>
        </div>
      </div>
    </div>
  );
}
