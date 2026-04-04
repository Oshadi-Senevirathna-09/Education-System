import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import "../styles/student-dashboard.css";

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
  status: "PENDING" | "PENDING_CONFIRMATION" | "PAID";
  amountLkr: number;
  createdAt: string;
  receiptNumber: string | null;
  gatewayPaidAt: string | null;
  receiptSnapshot: string | null;
  user: { id: string; fullName: string; email: string };
  paper: Paper;
};

type AdminSubmission = {
  id: string;
  status: "SUBMITTED" | "CORRECTED";
  createdAt: string;
  answerPath: string;
  correctedPath: string | null;
  feedbackNote: string | null;
  scorePercent: number | null;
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

type InboxRow = {
  id: string;
  studentId: string;
  body: string;
  createdAt: string;
  student: { id: string; fullName: string; email: string };
};

type ThreadMsg = {
  id: string;
  fromStudent: boolean;
  body: string;
  createdAt: string;
  admin: { id: string; fullName: string } | null;
};

type TabKey = "upload" | "submissions" | "purchases" | "messages" | "admins";

export function AdminDashboard() {
  const { auth, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>("upload");
  const [search, setSearch] = useState("");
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
  const [correctMeta, setCorrectMeta] = useState<Record<string, { feedback?: string; score?: string }>>({});
  const [inbox, setInbox] = useState<InboxRow[]>([]);
  const [msgStudentId, setMsgStudentId] = useState<string | null>(null);
  const [threadMsgs, setThreadMsgs] = useState<ThreadMsg[]>([]);
  const [replyBody, setReplyBody] = useState("");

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

  async function loadInbox() {
    const res = await api.get("/api/messages/admin/inbox");
    setInbox(res.data.threads);
  }

  async function openThread(studentId: string) {
    setMsgStudentId(studentId);
    const res = await api.get(`/api/messages/admin/thread/${studentId}`);
    setThreadMsgs(res.data.messages);
  }

  async function sendReply() {
    if (!msgStudentId || !replyBody.trim()) return;
    setBusyId("reply");
    setMessage(null);
    try {
      await api.post(`/api/messages/admin/thread/${msgStudentId}`, { body: replyBody.trim() });
      setReplyBody("");
      await openThread(msgStudentId);
      await loadInbox();
      setMessage("Reply sent.");
    } catch (err: any) {
      setMessage(err?.response?.data?.error || "Reply failed");
    } finally {
      setBusyId(null);
    }
  }

  useEffect(() => {
    if (auth.status === "admin") void loadAdminLists();
  }, [auth.status]);

  if (auth.status !== "admin") {
    return (
      <div className="stuPanel">
        <div className="stuPanelTitle">Admin dashboard</div>
        <p className="stuPanelHint">Please login as admin.</p>
      </div>
    );
  }

  const isHeadAdmin = auth.role === "head";

  const navItems = (
    [
      { key: "upload" as const, label: "Upload paper", icon: "📤" },
      { key: "submissions" as const, label: "Submissions", icon: "📋" },
      { key: "purchases" as const, label: "Purchases", icon: "💳" },
      { key: "messages" as const, label: "Messages", icon: "💬" },
      { key: "admins" as const, label: "Admin approvals", icon: "✓", headOnly: true as const },
    ] as const
  ).filter((item) => !("headOnly" in item && item.headOnly) || isHeadAdmin);

  async function uploadPaper(e: FormEvent<HTMLFormElement>) {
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
      const meta = correctMeta[submissionId];
      if (meta?.feedback?.trim()) fd.append("feedbackNote", meta.feedback.trim());
      if (meta?.score?.trim()) fd.append("scorePercent", meta.score.trim());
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

  const filteredSubmissions = submissions.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.paper.title.toLowerCase().includes(q) ||
      s.user.fullName.toLowerCase().includes(q) ||
      s.user.email.toLowerCase().includes(q)
    );
  });

  const filteredPurchases = purchases.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.paper.title.toLowerCase().includes(q) ||
      p.user.fullName.toLowerCase().includes(q) ||
      p.user.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="stuDash">
      <aside className="stuDashSidebar">
        <div className="stuDashBrand">
          <div className="stuDashBrandIcon">⚙️</div>
          <div className="stuDashBrandText">Staff portal</div>
        </div>
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`stuDashNavBtn${tab === item.key ? " active" : ""}`}
            onClick={() => {
              setTab(item.key);
              setMessage(null);
              if (item.key === "messages") void loadInbox();
              if (item.key === "admins") void loadPendingAdmins();
            }}
          >
            <span className="stuDashNavIcon">{item.icon}</span>
            {item.label}
          </button>
        ))}
        <div className="stuDashNavSpacer" />
        <div className="stuDashLogout">
          <button
            type="button"
            className="stuDashNavBtn"
            onClick={() => {
              logout();
              navigate("/");
            }}
          >
            <span className="stuDashNavIcon">⎋</span>
            Logout
          </button>
        </div>
      </aside>

      <div className="stuDashMain">
        <header className="stuDashTop">
          <div className="stuDashSearch">
            <input
              placeholder="Search submissions or purchases…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search"
            />
          </div>
          <div className="stuDashProfile">
            <div className="stuDashAvatar">A</div>
            <div className="stuDashProfileText">
              <span className="stuDashProfileName">Administrator</span>
              <span className="stuDashProfileMeta">{isHeadAdmin ? "Head admin" : "Staff"}</span>
            </div>
          </div>
        </header>

        <div className="stuDashContent">
          {tab === "upload" && (
            <section className="stuWelcome">
              <div>
                <div className="stuWelcomeDate">{new Date().toLocaleDateString(undefined, { dateStyle: "long" })}</div>
                <h2>Upload revision papers</h2>
                <p>Add O/L and A/L ICT PDFs for students. Files are stored securely and only served through the portal.</p>
              </div>
              <div className="stuWelcomeArt" aria-hidden>
                📄
              </div>
            </section>
          )}

          {message && <div className="stuNotice">{message}</div>}

          {tab === "upload" && (
            <form className="stuPanel stuPanelStack" onSubmit={uploadPaper}>
              <div>
                <h3 className="stuPanelTitle">New paper (PDF)</h3>
                <p className="stuPanelHint">Metadata is shown to students in the library.</p>
              </div>
              <div className="stuCourseGrid">
                <label className="stuField">
                  <span>Level</span>
                  <select value={level} onChange={(e) => setLevel(e.target.value as "OL" | "AL")}>
                    <option value="OL">O/L</option>
                    <option value="AL">A/L</option>
                  </select>
                </label>
                <label className="stuField">
                  <span>Subject</span>
                  <input value={subject} onChange={(e) => setSubject(e.target.value)} required />
                </label>
                <label className="stuField">
                  <span>Unit</span>
                  <input value={unit} onChange={(e) => setUnit(e.target.value)} required />
                </label>
                <label className="stuField">
                  <span>Title</span>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} required />
                </label>
              </div>
              <label className="stuField">
                <span>PDF file</span>
                <input type="file" accept=".pdf" onChange={(e) => setPdf(e.target.files?.[0] || null)} />
              </label>
              <button type="submit" className="stuBtn primary" disabled={busyId === "upload-paper"}>
                {busyId === "upload-paper" ? "Uploading…" : "Upload paper"}
              </button>
            </form>
          )}

          {tab === "submissions" && (
            <div className="stuPanelStack">
              <div className="stuPanel">
                <h3 className="stuPanelTitle">Submissions</h3>
                <p className="stuPanelHint">Upload corrected files and optional feedback for students.</p>
              </div>
              {filteredSubmissions.length === 0 && <p className="stuPaperMeta">No submissions match your search.</p>}
              {filteredSubmissions.map((s) => (
                <div key={s.id} className="stuPaperCard" style={{ background: "#fff", flexWrap: "wrap" }}>
                  <div className="stuPaperCardMain" style={{ flex: "1 1 280px" }}>
                    <div className="stuPaperIcon">📝</div>
                    <div>
                      <h3>{s.paper.title}</h3>
                      <div className="stuPaperMeta">
                        {s.paper.level} • {s.paper.subject} • {s.paper.unit}
                      </div>
                      <div className="stuPaperMeta">
                        Student: <strong>{s.user.fullName}</strong> ({s.user.email})
                      </div>
                      <span className="stuTag paid">{s.status}</span>
                    </div>
                  </div>
                  <div className="stuBtnRow" style={{ flex: "1 1 220px" }}>
                    <a className="stuBtn secondary" href={s.answerPath} target="_blank" rel="noreferrer">
                      View answers
                    </a>
                    {s.correctedPath && (
                      <a className="stuBtn secondary" href={s.correctedPath} target="_blank" rel="noreferrer">
                        View corrected
                      </a>
                    )}
                    <label className="stuField" style={{ marginBottom: 0 }}>
                      <span>Feedback (optional)</span>
                      <input
                        value={correctMeta[s.id]?.feedback || ""}
                        onChange={(e) =>
                          setCorrectMeta((m) => ({
                            ...m,
                            [s.id]: { ...m[s.id], feedback: e.target.value },
                          }))
                        }
                        placeholder="Note for student"
                      />
                    </label>
                    <label className="stuField" style={{ marginBottom: 0 }}>
                      <span>Score % (optional)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={correctMeta[s.id]?.score || ""}
                        onChange={(e) =>
                          setCorrectMeta((m) => ({
                            ...m,
                            [s.id]: { ...m[s.id], score: e.target.value },
                          }))
                        }
                        placeholder="0–100"
                      />
                    </label>
                    <label className="stuBtn secondary" style={{ textAlign: "center", cursor: "pointer" }}>
                      {busyId === s.id ? "Uploading…" : "Upload corrected"}
                      <input
                        type="file"
                        hidden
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

          {tab === "messages" && (
            <div className="stuTwoCol" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className="stuPanel stuPanelStack">
                <h3 className="stuPanelTitle">Student threads</h3>
                <p className="stuPanelHint">Open a conversation to reply.</p>
                {inbox.length === 0 && <p className="stuPaperMeta">No student messages yet.</p>}
                {inbox.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    className={`stuThreadListBtn${msgStudentId === row.studentId ? " active" : ""}`}
                    onClick={() => void openThread(row.studentId)}
                  >
                    <div style={{ fontWeight: 700 }}>{row.student.fullName}</div>
                    <div className="stuPaperMeta">{row.student.email}</div>
                    <div className="stuPaperMeta" style={{ marginTop: 6 }}>
                      {row.body.slice(0, 100)}
                      {row.body.length > 100 ? "…" : ""}
                    </div>
                  </button>
                ))}
              </div>
              <div className="stuPanel stuPanelStack">
                <h3 className="stuPanelTitle">Conversation</h3>
                {!msgStudentId && <p className="stuPanelHint">Select a student on the left.</p>}
                {msgStudentId && (
                  <>
                    <div className="stack" style={{ maxHeight: 320, overflow: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
                      {threadMsgs.map((m) => (
                        <div key={m.id} className={`stuMsgCard${m.fromStudent ? " student" : ""}`}>
                          <div className="stuPaperMeta">
                            {m.fromStudent ? "Student" : m.admin?.fullName || "Staff"} ·{" "}
                            {new Date(m.createdAt).toLocaleString()}
                          </div>
                          <div>{m.body}</div>
                        </div>
                      ))}
                    </div>
                    <label className="stuField">
                      <span>Reply</span>
                      <textarea value={replyBody} onChange={(e) => setReplyBody(e.target.value)} rows={4} />
                    </label>
                    <button type="button" className="stuBtn primary" disabled={busyId === "reply"} onClick={() => void sendReply()}>
                      {busyId === "reply" ? "Sending…" : "Send reply"}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {tab === "purchases" && (
            <div className="stuPanelStack">
              <div className="stuPanel">
                <h3 className="stuPanelTitle">Purchases</h3>
                <p className="stuPanelHint">Mark bank transfers as paid after you confirm payment.</p>
              </div>
              {filteredPurchases.length === 0 && <p className="stuPaperMeta">No purchases match your search.</p>}
              {filteredPurchases.map((p) => {
                const statusLabel =
                  p.status === "PENDING_CONFIRMATION"
                    ? "Awaiting confirmation (receipt)"
                    : p.status === "PENDING"
                      ? "Request pending"
                      : "PAID";
                let receiptPretty: string | null = null;
                if (p.receiptSnapshot) {
                  try {
                    receiptPretty = JSON.stringify(JSON.parse(p.receiptSnapshot), null, 2);
                  } catch {
                    receiptPretty = p.receiptSnapshot;
                  }
                }
                return (
                  <div key={p.id} className="stuPaperCard" style={{ background: "#fff", flexDirection: "column" }}>
                    <div className="stuPaperCardTop">
                      <div className="stuPaperCardMain">
                        <div className="stuPaperIcon">💳</div>
                        <div>
                          <h3>{p.paper.title}</h3>
                          <div className="stuPaperMeta">
                            {p.user.fullName} · {p.user.email}
                          </div>
                          <div className="stuPaperMeta">Rs. {p.amountLkr}</div>
                          <span
                            className={`stuTag ${
                              p.status === "PAID" ? "free" : p.status === "PENDING_CONFIRMATION" ? "confirm" : "pending"
                            }`}
                          >
                            {statusLabel}
                          </span>
                          {p.receiptNumber && (
                            <div className="stuPaperMeta" style={{ marginTop: 8 }}>
                              Receipt: <strong>{p.receiptNumber}</strong>
                              {p.gatewayPaidAt && (
                                <> · Gateway time: {new Date(p.gatewayPaidAt).toLocaleString()}</>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="stuPaperCardActions">
                        <button
                          type="button"
                          className="stuBtn primary"
                          disabled={p.status === "PAID" || busyId === p.id}
                          onClick={() => void markPaid(p.id)}
                        >
                          {p.status === "PAID" ? "Paid" : busyId === p.id ? "Saving…" : "Confirm payment (PAID)"}
                        </button>
                      </div>
                    </div>
                    {receiptPretty && (
                      <pre
                        className="stuPaperMeta"
                        style={{
                          margin: 0,
                          padding: 12,
                          background: "#f8fafc",
                          borderRadius: 10,
                          fontSize: 11,
                          overflow: "auto",
                          maxHeight: 160,
                          border: "1px solid var(--portal-border, #e2e8f0)",
                        }}
                      >
                        {receiptPretty}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === "admins" && isHeadAdmin && (
            <div className="stuPanelStack">
              <div className="stuPanel">
                <h3 className="stuPanelTitle">Pending admin approvals</h3>
                <p className="stuPanelHint">Approve or reject new staff accounts.</p>
              </div>
              {pendingAdmins.length === 0 && <p className="stuPaperMeta">No pending admins.</p>}
              {pendingAdmins.map((a) => (
                <div key={a.id} className="stuPaperCard" style={{ background: "#fff", flexDirection: "column", alignItems: "stretch" }}>
                  <div>
                    <h3>{a.fullName}</h3>
                    <div className="stuPaperMeta">
                      {a.username} · {a.email}
                    </div>
                    <div className="stuPaperMeta">Requested: {new Date(a.createdAt).toLocaleString()}</div>
                    <span className="stuTag pending">{a.status}</span>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    <button
                      type="button"
                      className="stuBtn primary"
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
                      {busyId === a.id ? "Saving…" : "Approve"}
                    </button>
                    <button
                      type="button"
                      className="stuBtn secondary"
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
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
