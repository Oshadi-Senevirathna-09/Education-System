import { useEffect, useMemo, useState } from "react";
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

type Submission = {
  id: string;
  paperId: string;
  answerPath: string;
  correctedPath: string | null;
  status: "SUBMITTED" | "CORRECTED";
  createdAt: string;
  paper: Paper;
};

type Purchase = {
  id: string;
  paperId: string;
  status: "PENDING" | "PAID";
  amountLkr: number;
  createdAt: string;
  paper: Paper;
};

export function StudentDashboard() {
  const { auth, refresh } = useAuth();
  const [papers, setPapers] = useState<Paper[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [level, setLevel] = useState<"" | "OL" | "AL">("");
  const [subject, setSubject] = useState("");
  const [unit, setUnit] = useState("");
  const [busyPaperId, setBusyPaperId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const [pRes, sRes, buyRes] = await Promise.all([
      api.get("/api/papers", { params: { level: level || undefined, subject: subject || undefined, unit: unit || undefined } }),
      api.get("/api/submissions/me"),
      api.get("/api/purchases/me"),
    ]);
    setPapers(pRes.data.papers);
    setSubmissions(sRes.data.submissions);
    setPurchases(buyRes.data.purchases);
  }

  useEffect(() => {
    void load();
  }, [level, subject, unit]);

  const submissionByPaper = useMemo(() => {
    const m = new Map<string, Submission>();
    for (const s of submissions) m.set(s.paperId, s);
    return m;
  }, [submissions]);

  const purchaseByPaper = useMemo(() => {
    const m = new Map<string, Purchase>();
    for (const p of purchases) m.set(p.paperId, p);
    return m;
  }, [purchases]);

  if (auth.status !== "student") {
    return (
      <div className="card">
        <div className="title">Student dashboard</div>
        <div className="muted small">Please login as a student.</div>
      </div>
    );
  }

  async function requestPurchase(paperId: string) {
    setBusyPaperId(paperId);
    setMessage(null);
    try {
      await api.post("/api/purchases", { paperId });
      await load();
      setMessage("Purchase request created (PENDING). Admin will mark it PAID after payment confirmation.");
    } catch (err: any) {
      setMessage(err?.response?.data?.error || "Failed to create purchase");
    } finally {
      setBusyPaperId(null);
    }
  }

  async function uploadAnswer(paperId: string, file: File) {
    setBusyPaperId(paperId);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("paperId", paperId);
      fd.append("answer", file);
      const res = await api.post("/api/submissions", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await Promise.all([load(), refresh()]);
      setMessage(res.data.usedFree ? "Submitted using your free first paper." : "Submitted successfully.");
    } catch (err: any) {
      setMessage(err?.response?.data?.error || "Upload failed");
    } finally {
      setBusyPaperId(null);
    }
  }

  return (
    <div className="stack">
      <div className="row between">
        <h1>Student dashboard</h1>
        <div className="pill">
          Free paper: <b>{auth.user.freePaperUsed ? "used" : "available"}</b>
        </div>
      </div>

      {message && <div className="notice">{message}</div>}

      <div className="card stack">
        <div className="title">Filter papers</div>
        <div className="grid3">
          <label className="field">
            <div>Level</div>
            <select value={level} onChange={(e) => setLevel(e.target.value as any)}>
              <option value="">All</option>
              <option value="OL">O/L</option>
              <option value="AL">A/L</option>
            </select>
          </label>
          <label className="field">
            <div>Subject</div>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="ICT" />
          </label>
          <label className="field">
            <div>Unit</div>
            <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Unit 01" />
          </label>
        </div>
      </div>

      <div className="stack">
        {papers.length === 0 && <div className="muted">No papers yet.</div>}

        {papers.map((paper) => {
          const sub = submissionByPaper.get(paper.id);
          const buy = purchaseByPaper.get(paper.id);
          const paid = buy?.status === "PAID";
          const pending = buy?.status === "PENDING";
          const isBusy = busyPaperId === paper.id;

          return (
            <div key={paper.id} className="card stack">
              <div className="row between">
                <div>
                  <div className="title">{paper.title}</div>
                  <div className="muted small">
                    {paper.level} • {paper.subject} • {paper.unit}
                  </div>
                </div>
                <a className="btn secondary" href={paper.pdfPath} target="_blank" rel="noreferrer">
                  Open paper (PDF)
                </a>
              </div>

              <div className="row wrap">
                {!sub && (
                  <>
                    <button className="btn secondary" disabled={isBusy || pending || paid} onClick={() => requestPurchase(paper.id)}>
                      {paid ? "Purchased" : pending ? "Purchase pending" : "Buy (Rs. 2000)"}
                    </button>
                    <label className="btn fileBtn">
                      {isBusy ? "Uploading..." : "Upload answers"}
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        disabled={isBusy}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void uploadAnswer(paper.id, f);
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                    <div className="muted small">
                      {auth.user.freePaperUsed
                        ? "If you already used your free paper, admin must mark your purchase PAID."
                        : "Your first submission is free (one time)."}
                    </div>
                  </>
                )}

                {sub && (
                  <>
                    <div className="pill">
                      Status: <b>{sub.status}</b>
                    </div>
                    <a className="btn secondary" href={sub.answerPath} target="_blank" rel="noreferrer">
                      Your uploaded answers
                    </a>
                    {sub.correctedPath ? (
                      <a className="btn" href={sub.correctedPath} target="_blank" rel="noreferrer">
                        Download corrected
                      </a>
                    ) : (
                      <div className="muted small">Waiting for admin correction.</div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

