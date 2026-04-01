import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, setAuthToken } from "../lib/api";
import { useAuth } from "../lib/auth";
import authCardImage from "../assets/img2.png";
import appLogo from "../assets/logo1.png";

export function StudentRegister() {
  const nav = useNavigate();
  const { refresh } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post("/api/auth/student/register", {
        fullName,
        email,
        password,
      });
      setAuthToken(res.data.token);
      await refresh();
      nav("/student");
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
          <h1 className="authTitle">Create Account</h1>
          <p className="authSubtitle">Register to access ICT revision papers and submissions</p>

          <form onSubmit={submit}>
            <div className="authInputGroup">
              <label>Full name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                required
              />
            </div>
            <div className="authInputGroup">
              <label>Email</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                placeholder="you@example.com"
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
            {error && <div className="error">{error}</div>}
            <button className="authPrimaryBtn" disabled={busy}>
              {busy ? "Creating..." : "Create account"}
            </button>
          </form>

          <p className="authSwitchText">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>

        <div className="authRight">
          <div className="authIllustrationContainer">
            <div className="authHexImageWrap">
              <img src={authCardImage} className="authCharacterImg" alt="3D Character" />
            </div>
            <div className="authHexOverlay" />
            <div className="authFloatingShape authShapeTop">▲</div>
            <div className="authFloatingShape authShapeBottom">▲</div>
          </div>
          <h2>Start Learning Faster</h2>
          <p>Create your account to unlock paper access, submissions, and progress tracking.</p>
        </div>
      </div>
    </div>
  );
}

