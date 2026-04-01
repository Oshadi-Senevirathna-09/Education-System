import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, setAuthToken } from "../lib/api";
import { useAuth } from "../lib/auth";
import authCardImage from "../assets/img2.png";
import appLogo from "../assets/logo1.png";

type StudentLoginProps = {
  cardImage?: string;
  signupPath?: string;
  signupText?: string;
  title?: string;
  subtitle?: string;
};

export function StudentLogin({
  cardImage = authCardImage,
  signupPath = "/signup",
  signupText = "Sign Up",
  title = "Welcome Back!",
  subtitle = "Please enter login details below",
}: StudentLoginProps) {
  const nav = useNavigate();
  const { refresh } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      try {
        const studentRes = await api.post("/api/auth/student/login", {
          email: identifier,
          password,
        });
        setAuthToken(studentRes.data.token);
      } catch {
        const adminRes = await api.post("/api/auth/admin/login", {
          username: identifier,
          password,
        });
        setAuthToken(adminRes.data.token);
      }
      await refresh();
      const me = await api.get("/api/auth/me");
      nav(me.data.type === "admin" ? "/admin" : "/student");
    } catch (err: any) {
      setError(err?.response?.data?.error || "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="authShell">
      <div className="authCard">
        <div className="authLeft">
          <img src={appLogo} alt="logo" className="authLogo" />
          <h1 className="authTitle">{title}</h1>
          <p className="authSubtitle">{subtitle}</p>

          <form onSubmit={submit}>
            <div className="authInputGroup">
              <label>Username or Email</label>
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin or your@email.com"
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
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="authSwitchText">
            Don&apos;t have an account? <Link to={signupPath}>{signupText}</Link>
          </p>
        </div>

        <div className="authRight">
          <div className="authIllustrationContainer">
            <div className="authHexImageWrap">
              <img src={cardImage} className="authCharacterImg" alt="3D Character" />
            </div>
            <div className="authHexOverlay" />
            <div className="authFloatingShape authShapeTop">▲</div>
            <div className="authFloatingShape authShapeBottom">▲</div>
          </div>
          <h2>Learn and Submit Anywhere</h2>
          <p>Students and admin can securely access the portal from one login screen.</p>
        </div>
      </div>
    </div>
  );
}

