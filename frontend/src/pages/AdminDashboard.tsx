import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

type Paper = {
  id: string;
  level: "OL" | "AL";
  subject: string;
  unit: string;
  title: string;
  pdfPath: string;
  createdAt: string;
};

type AdminPurchase = {
  id: string;
  status: "PENDING" | "PAID";
  amountLkr: number;
  createdAt: string;
  user: { id: string; fullName: string; email: string };
  paper: Paper;
};

type AdminSubmission = {
  id: string;
  status: "SUBMITTED" | "CORRECTED";
  createdAt: string;
  answerPath: string;
  correctedPath: string | null;
  user: { id: string; fullName: string; email: string };
  paper: Paper;
};

type PendingAdmin = {
  id: string;
  fullName: string;
  email: string;
  username: string;
  createdAt: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
};

export function AdminDashboard() {
  const { auth } = useAuth();
  const [tab, setTab] = useState<"upload" | "submissions" | "purchases" | "admins">("upload");
  const [message, setMessage] = useState<string | null>(null);

  const [level, setLevel] = useState<"OL" | "AL">("OL");
  const [subject, setSubject] = useState("ICT");
  const [unit, setUnit] = useState("Unit 01");
  const [title, setTitle] = useState("Paper 01");
  const [pdf, setPdf] = useState<File | null>(null);

  const [submissions, setSubmissions] = useState<AdminSubmission[]>([]);
  const [purchases, setPurchases] = useState<AdminPurchase[]>([]);
  const [pendingAdmins, setPendingAdmins] = useState<PendingAdmin[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadAdminLists() {
    const [sRes, pRes] = await Promise.all([
      api.get("/api/submissions/admin"),
      api.get("/api/purchases/admin"),
    ]);
    setSubmissions(sRes.data.submissions);
    setPurchases(pRes.data.purchases);
  }

  async function loadPendingAdmins() {
    const res = await api.get("/api/auth/admin/pending");
    setPendingAdmins(res.data.admins);
  }

  useEffect(() => {
    if (auth.status === "admin") void loadAdminLists();
  }, [auth.status]);

  if (auth.status !== "admin") {
    return (
      <div className="card">
        <div className="title">Admin dashboard</div>
        <div className="muted small">Please login as admin.</div>
      </div>
    );
  }

  const isHeadAdmin = auth.role === "head";

  async function uploadPaper(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!pdf) {
      setMessage("Please choose a PDF file.");
      return;
    }

    setBusyId("upload-paper");
    try {
      const fd = new FormData();
      fd.append("level", level);
      fd.append("subject", subject);
      fd.append("unit", unit);
      fd.append("title", title);
      fd.append("pdf", pdf);
      await api.post("/api/papers", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setPdf(null);
      setMessage("Paper uploaded.");
    } catch (err: any) {
      setMessage(err?.response?.data?.error || "Upload failed");
    } finally {
      setBusyId(null);
    }
  }

  async function markPaid(purchaseId: string) {
    setBusyId(purchaseId);
    setMessage(null);
    try {
      await api.post(`/api/purchases/admin/${purchaseId}/mark-paid`);
      await loadAdminLists();
      setMessage("Marked as PAID.");
    } catch (err: any) {
      setMessage(err?.response?.data?.error || "Failed to mark paid");
    } finally {
      setBusyId(null);
    }
  }

  async function uploadCorrected(submissionId: string, file: File) {
    setBusyId(submissionId);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("corrected", file);
      await api.post(`/api/submissions/admin/${submissionId}/upload-corrected`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await loadAdminLists();
      setMessage("Corrected file uploaded.");
    } catch (err: any) {
      setMessage(err?.response?.data?.error || "Upload failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="stack">
      <div className="row between">
        <h1>Admin dashboard</h1>
        <div className="row">
          <button className={`btn ${tab === "upload" ? "" : "secondary"}`} onClick={() => setTab("upload")}>
            Upload paper
          </button>
          <button className={`btn ${tab === "submissions" ? "" : "secondary"}`} onClick={() => setTab("submissions")}>
            Submissions
          </button>
          <button className={`btn ${tab === "purchases" ? "" : "secondary"}`} onClick={() => setTab("purchases")}>
            Purchases
          </button>
          {isHeadAdmin && (
            <button
              className={`btn ${tab === "admins" ? "" : "secondary"}`}
              onClick={() => {
                setTab("admins");
                void loadPendingAdmins();
              }}
            >
              Admin approvals
            </button>
          )}
        </div>
      </div>

      {message && <div className="notice">{message}</div>}

      {tab === "upload" && (
        <form className="card stack" onSubmit={uploadPaper}>
          <div className="title">Upload a new paper (PDF)</div>
          <div className="grid2">
            <label className="field">
              <div>Level</div>
              <select value={level} onChange={(e) => setLevel(e.target.value as any)}>
                <option value="OL">O/L</option>
                <option value="AL">A/L</option>
              </select>
            </label>
            <label className="field">
              <div>Subject</div>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} required />
            </label>
            <label className="field">
              <div>Unit</div>
              <input value={unit} onChange={(e) => setUnit(e.target.value)} required />
            </label>
            <label className="field">
              <div>Title</div>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </label>
          </div>

          <label className="field">
            <div>PDF file</div>
            <input type="file" accept=".pdf" onChange={(e) => setPdf(e.target.files?.[0] || null)} />
          </label>

          <button className="btn" disabled={busyId === "upload-paper"}>
            {busyId === "upload-paper" ? "Uploading..." : "Upload paper"}
          </button>
        </form>
      )}

      {tab === "submissions" && (
        <div className="stack">
          <div className="card">
            <div className="title">Submissions</div>
            <div className="muted small">Upload corrected file for each submission.</div>
          </div>

          {submissions.length === 0 && <div className="muted">No submissions yet.</div>}
          {submissions.map((s) => (
            <div key={s.id} className="card stack">
              <div className="row between">
                <div>
                  <div className="title">{s.paper.title}</div>
                  <div className="muted small">
                    {s.paper.level} • {s.paper.subject} • {s.paper.unit}
                  </div>
                  <div className="muted small">
                    Student: <b>{s.user.fullName}</b> ({s.user.email})
                  </div>
                </div>
                <div className="pill">
                  Status: <b>{s.status}</b>
                </div>
              </div>

              <div className="row wrap">
                <a className="btn secondary" href={s.answerPath} target="_blank" rel="noreferrer">
                  View answer upload
                </a>
                {s.correctedPath && (
                  <a className="btn secondary" href={s.correctedPath} target="_blank" rel="noreferrer">
                    View corrected
                  </a>
                )}

                <label className="btn fileBtn">
                  {busyId === s.id ? "Uploading..." : "Upload corrected"}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    disabled={busyId === s.id}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void uploadCorrected(s.id, f);
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "purchases" && (
        <div className="stack">
          <div className="card">
            <div className="title">Purchases</div>
            <div className="muted small">Mark purchases as PAID after confirming payment.</div>
          </div>

          {purchases.length === 0 && <div className="muted">No purchases yet.</div>}
          {purchases.map((p) => (
            <div key={p.id} className="card stack">
              <div className="row between">
                <div>
                  <div className="title">{p.paper.title}</div>
                  <div className="muted small">
                    Student: <b>{p.user.fullName}</b> ({p.user.email})
                  </div>
                  <div className="muted small">
                    Amount: <b>Rs. {p.amountLkr}</b>
                  </div>
                </div>
                <div className="row">
                  <div className="pill">
                    Status: <b>{p.status}</b>
                  </div>
                  <button className="btn" disabled={p.status === "PAID" || busyId === p.id} onClick={() => markPaid(p.id)}>
                    {p.status === "PAID" ? "Paid" : busyId === p.id ? "Saving..." : "Mark PAID"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "admins" && isHeadAdmin && (
        <div className="stack">
          <div className="card">
            <div className="title">Pending admin approvals</div>
            <div className="muted small">
              Approve or reject newly registered admins. Approved admins receive an email notification and can log in.
            </div>
          </div>

          {pendingAdmins.length === 0 && <div className="muted">No pending admins.</div>}
          {pendingAdmins.map((a) => (
            <div key={a.id} className="card stack">
              <div className="row between">
                <div>
                  <div className="title">{a.fullName}</div>
                  <div className="muted small">
                    {a.username} • {a.email}
                  </div>
                  <div className="muted small">Requested: {new Date(a.createdAt).toLocaleString()}</div>
                </div>
                <div className="pill">
                  Status: <b>{a.status}</b>
                </div>
              </div>

              <div className="row wrap">
                <button
                  className="btn"
                  disabled={busyId === a.id}
                  onClick={async () => {
                    setBusyId(a.id);
                    setMessage(null);
                    try {
                      await api.post(`/api/auth/admin/${a.id}/approve`);
                      await loadPendingAdmins();
                      setMessage(`Approved ${a.username}.`);
                    } catch (err: any) {
                      setMessage(err?.response?.data?.error || "Approve failed");
                    } finally {
                      setBusyId(null);
                    }
                  }}
                >
                  {busyId === a.id ? "Saving..." : "Approve"}
                </button>
                <button
                  className="btn secondary"
                  disabled={busyId === a.id}
                  onClick={async () => {
                    setBusyId(a.id);
                    setMessage(null);
                    try {
                      await api.post(`/api/auth/admin/${a.id}/reject`);
                      await loadPendingAdmins();
                      setMessage(`Rejected ${a.username}.`);
                    } catch (err: any) {
                      setMessage(err?.response?.data?.error || "Reject failed");
                    } finally {
                      setBusyId(null);
                    }
                  }}
                >
                  {busyId === a.id ? "Saving..." : "Reject"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

