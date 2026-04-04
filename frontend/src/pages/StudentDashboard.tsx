import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, axiosErrorMessage } from "../lib/api";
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

type Submission = {
  id: string;
  paperId: string;
  answerPath: string;
  correctedPath: string | null;
  status: "SUBMITTED" | "CORRECTED";
  createdAt: string;
  feedbackNote: string | null;
  scorePercent: number | null;
  paper: Paper;
};

type Purchase = {
  id: string;
  paperId: string;
  status: "PENDING" | "PENDING_CONFIRMATION" | "PAID";
  amountLkr: number;
  createdAt: string;
  receiptNumber: string | null;
  gatewayPaidAt: string | null;
  receiptSnapshot: string | null;
  paper: Paper;
};

type PaperDownload = { paperId: string; createdAt: string };

type PublicSettings = {
  bankName: string;
  bankBranch: string;
  accountName: string;
  accountNumber: string;
  paymentPortalUrl: string;
  paperPriceLkr: number;
};

type StudentMessage = {
  id: string;
  createdAt: string;
  fromStudent: boolean;
  body: string;
  admin: { id: string; fullName: string } | null;
};

type AdminContact = { id: string; fullName: string };

type NavKey = "dashboard" | "payment" | "courses" | "results" | "feedback" | "messages";

export function StudentDashboard() {
  const { auth, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [nav, setNav] = useState<NavKey>("dashboard");
  const [search, setSearch] = useState("");

  const [papers, setPapers] = useState<Paper[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [downloads, setDownloads] = useState<PaperDownload[]>([]);
  const [settings, setSettings] = useState<PublicSettings | null>(null);

  const [level, setLevel] = useState<"" | "OL" | "AL">("");
  const [busyPaperId, setBusyPaperId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [admins, setAdmins] = useState<AdminContact[]>([]);
  const [messages, setMessages] = useState<StudentMessage[]>([]);
  const [msgAdminId, setMsgAdminId] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [msgBusy, setMsgBusy] = useState(false);
  const [payModalPaper, setPayModalPaper] = useState<Paper | null>(null);

  const loadCore = useCallback(async () => {
    setError(null);
    const q = { level: level || undefined };
    const settled = await Promise.allSettled([
      api.get("/api/papers", { params: q }),
      api.get("/api/submissions/me"),
      api.get("/api/purchases/me"),
      api.get("/api/papers/my/downloads"),
      api.get("/api/settings/public"),
    ]);

    const errs: string[] = [];

    if (settled[0].status === "fulfilled") {
      setPapers(settled[0].value.data.papers ?? []);
    } else {
      errs.push(`Papers: ${axiosErrorMessage(settled[0].reason)}`);
      setPapers([]);
    }

    if (settled[1].status === "fulfilled") {
      setSubmissions(settled[1].value.data.submissions ?? []);
    } else {
      errs.push(`Submissions: ${axiosErrorMessage(settled[1].reason)}`);
      setSubmissions([]);
    }

    if (settled[2].status === "fulfilled") {
      setPurchases(settled[2].value.data.purchases ?? []);
    } else {
      errs.push(`Purchases: ${axiosErrorMessage(settled[2].reason)}`);
      setPurchases([]);
    }

    if (settled[3].status === "fulfilled") {
      setDownloads(settled[3].value.data.downloads ?? []);
    } else {
      errs.push(`Downloads: ${axiosErrorMessage(settled[3].reason)}`);
      setDownloads([]);
    }

    if (settled[4].status === "fulfilled") {
      setSettings(settled[4].value.data);
    } else {
      errs.push(`Settings: ${axiosErrorMessage(settled[4].reason)}`);
      setSettings(null);
    }

    setError(errs.length ? errs.join(" ") : null);
  }, [level]);

  const loadMessaging = useCallback(async () => {
    setError(null);
    const settled = await Promise.allSettled([api.get("/api/admins/for-messaging"), api.get("/api/messages/me")]);

    const errs: string[] = [];

    if (settled[0].status === "fulfilled") {
      const list = settled[0].value.data.admins ?? [];
      setAdmins(list);
      setMsgAdminId((prev) => prev || list[0]?.id || "");
    } else {
      errs.push(`Teachers: ${axiosErrorMessage(settled[0].reason)}`);
      setAdmins([]);
    }

    if (settled[1].status === "fulfilled") {
      setMessages(settled[1].value.data.messages ?? []);
    } else {
      errs.push(`Messages: ${axiosErrorMessage(settled[1].reason)}`);
      setMessages([]);
    }

    setError(errs.length ? errs.join(" ") : null);
  }, []);

  useEffect(() => {
    if (auth.status !== "student") return;
    void loadCore().catch((e) => setError(axiosErrorMessage(e)));
  }, [auth.status, loadCore]);

  useEffect(() => {
    if (auth.status !== "student") return;
    void api
      .get("/api/admins/for-messaging")
      .then((r) => {
        setAdmins(r.data.admins ?? []);
        setMsgAdminId((prev) => prev || r.data.admins[0]?.id || "");
      })
      .catch(() => {
        setAdmins([]);
      });
  }, [auth.status]);

  useEffect(() => {
    if (auth.status !== "student" || nav !== "messages") return;
    void loadMessaging().catch((e) => setError(axiosErrorMessage(e)));
  }, [auth.status, nav, loadMessaging]);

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

  const downloadSet = useMemo(() => new Set(downloads.map((d) => d.paperId)), [downloads]);

  const freePaperId = auth.status === "student" ? auth.user.freePaperId : null;
  const hasFreeSlot = !freePaperId;

  const paperPrice = settings?.paperPriceLkr ?? 2000;
  const portalUrl = settings?.paymentPortalUrl?.trim() || "";

  const paidTotal = useMemo(
    () => purchases.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amountLkr, 0),
    [purchases],
  );
  const pendingTotal = useMemo(
    () =>
      purchases
        .filter((p) => p.status === "PENDING" || p.status === "PENDING_CONFIRMATION")
        .reduce((s, p) => s + p.amountLkr, 0),
    [purchases],
  );
  const lockedPayable = useMemo(() => {
    let n = 0;
    for (const paper of papers) {
      const p = purchaseByPaper.get(paper.id);
      const paid = p?.status === "PAID";
      const isFreePaper = freePaperId === paper.id;
      if (paid || isFreePaper) continue;
      if (hasFreeSlot) continue;
      if (p?.status === "PENDING" || p?.status === "PENDING_CONFIRMATION") continue;
      n += 1;
    }
    return n * paperPrice;
  }, [papers, purchaseByPaper, freePaperId, hasFreeSlot, paperPrice]);

  function paperAccessLabel(paper: Paper) {
    const pr = purchaseByPaper.get(paper.id);
    const paid = pr?.status === "PAID";
    const pendingConfirmation = pr?.status === "PENDING_CONFIRMATION";
    const legacyPending = pr?.status === "PENDING";
    const isFree = freePaperId === paper.id;
    const canTakeFree = hasFreeSlot && !paid;
    return {
      paid,
      pendingConfirmation,
      legacyPending,
      receiptNumber: pr?.receiptNumber ?? null,
      isFree,
      canTakeFree,
    };
  }

  function canDownloadPaper(paper: Paper) {
    const { paid, isFree, canTakeFree } = paperAccessLabel(paper);
    return paid || isFree || canTakeFree;
  }

  async function downloadPaper(paper: Paper) {
    setBusyPaperId(paper.id);
    setError(null);
    try {
      const res = await api.get(`/api/papers/${paper.id}/download`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${paper.title}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      await Promise.all([loadCore(), refresh()]);
      setMessage("Paper downloaded.");
    } catch (err: any) {
      const msg = err?.response?.data?.error;
      if (typeof msg === "string") setError(msg);
      else if (err?.response?.status === 403) setError("Pay or use the payment portal to unlock this paper.");
      else setError("Download failed.");
    } finally {
      setBusyPaperId(null);
    }
  }

  async function completeDummyPay() {
    if (!payModalPaper) return;
    setBusyPaperId(payModalPaper.id);
    setError(null);
    try {
      const res = await api.post("/api/purchases/dummy-pay", { paperId: payModalPaper.id });
      setPayModalPaper(null);
      setMessage(
        res.data?.message ||
          "Payment recorded. Check your email for the receipt (if SMTP is configured). Staff must confirm before download unlocks.",
      );
      await loadCore();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Payment could not be recorded");
    } finally {
      setBusyPaperId(null);
    }
  }

  function openPaymentPortal() {
    if (portalUrl) window.open(portalUrl, "_blank", "noopener,noreferrer");
    else setError("External payment portal URL is not set (PAYMENT_PORTAL_URL). Use Pay to unlock for the demo checkout.");
  }

  async function uploadAnswer(paperId: string, file: File) {
    setBusyPaperId(paperId);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("paperId", paperId);
      fd.append("answer", file);
      await api.post("/api/submissions", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await Promise.all([loadCore(), refresh()]);
      setMessage("Answers uploaded.");
    } catch (err: any) {
      setError(err?.response?.data?.error || "Upload failed");
    } finally {
      setBusyPaperId(null);
    }
  }

  async function sendMessage() {
    if (!msgAdminId || !msgBody.trim()) return;
    setMsgBusy(true);
    setError(null);
    try {
      await api.post("/api/messages/me", { adminId: msgAdminId, body: msgBody.trim() });
      setMsgBody("");
      await loadMessaging();
      setMessage("Message sent.");
    } catch (err: any) {
      setError(err?.response?.data?.error || "Could not send message");
    } finally {
      setMsgBusy(false);
    }
  }

  const filteredPapers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return papers.filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.unit.toLowerCase().includes(q) ||
        p.subject.toLowerCase().includes(q),
    );
  }, [papers, search]);

  const coursesPapers = useMemo(() => {
    return papers.filter((p) => {
      const paid = purchaseByPaper.get(p.id)?.status === "PAID";
      const isFree = freePaperId === p.id;
      const dl = downloadSet.has(p.id);
      return paid || isFree || dl;
    });
  }, [papers, purchaseByPaper, freePaperId, downloadSet]);

  const filteredCourses = useMemo(() => {
    const byLevel = level ? coursesPapers.filter((p) => p.level === level) : coursesPapers;
    const q = search.trim().toLowerCase();
    return byLevel.filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.unit.toLowerCase().includes(q) ||
        p.subject.toLowerCase().includes(q),
    );
  }, [coursesPapers, level, search]);

  function resultPercent(sub: Submission) {
    if (sub.scorePercent != null) return Math.min(100, Math.max(0, sub.scorePercent));
    if (sub.status === "CORRECTED") return 100;
    if (sub.status === "SUBMITTED") return 60;
    return 25;
  }

  function resultLabel(sub: Submission) {
    if (sub.scorePercent != null) return `Score ${sub.scorePercent}%`;
    if (sub.status === "CORRECTED") return "Corrected";
    return "Awaiting correction";
  }

  if (auth.status !== "student") {
    return (
      <div className="card">
        <div className="title">Student dashboard</div>
        <div className="muted small">Please login as a student.</div>
      </div>
    );
  }

  const initials = auth.user.fullName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navItems: { key: NavKey; label: string; icon: string }[] = [
    { key: "dashboard", label: "Dashboard", icon: "▣" },
    { key: "payment", label: "PaymentInfo", icon: "◈" },
    { key: "courses", label: "Courses", icon: "◆" },
    { key: "results", label: "Results", icon: "◎" },
    { key: "feedback", label: "FeedBacks", icon: "✉" },
    { key: "messages", label: "MessageTo Teacher", icon: "💬" },
  ];

  return (
    <div className="stuDash">
      <aside className="stuDashSidebar">
        <div className="stuDashBrand">
          <div className="stuDashBrandIcon">🎓</div>
          <div className="stuDashBrandText">Revision Portal</div>
        </div>
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`stuDashNavBtn${nav === item.key ? " active" : ""}`}
            onClick={() => {
              setNav(item.key);
              setMessage(null);
              setError(null);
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
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search papers"
            />
          </div>
          <div className="stuDashProfile">
            <button type="button" className="stuDashBell" aria-label="Notifications">
              <span className="stuDashBellDot" />
              🔔
            </button>
            <div className="stuDashAvatar">{initials}</div>
            <div className="stuDashProfileText">
              <span className="stuDashProfileName">{auth.user.fullName}</span>
              <span className="stuDashProfileMeta">ICT • O/L & A/L</span>
            </div>
          </div>
        </header>

        <div className="stuDashContent">
          {message && <div className="stuNotice">{message}</div>}
          {error && <div className="stuErr">{error}</div>}

          {nav === "dashboard" && (
            <>
              <section className="stuWelcome">
                <div>
                  <div className="stuWelcomeDate">{new Date().toLocaleDateString(undefined, { dateStyle: "long" })}</div>
                  <h2>Welcome back, {auth.user.fullName.split(" ")[0]}!</h2>
                  <p>
                    Your first paper is free. For more papers, use <strong>Pay to unlock</strong> to run the demo
                    checkout (receipt by email when SMTP is set). Download stays locked until a teacher confirms payment
                    in the staff portal.
                  </p>
                </div>
                <div className="stuWelcomeArt" aria-hidden>
                  📚
                </div>
              </section>

              <div className="stuTwoCol">
                <div>
                  <div className="stuSectionTitle">
                    <span>Available papers</span>
                  </div>
                  <div className="stuCourseGrid">
                    {filteredPapers.length === 0 && <div className="muted">No papers match your search.</div>}
                    {filteredPapers.map((paper) => {
                      const sub = submissionByPaper.get(paper.id);
                      const { paid, pendingConfirmation, legacyPending, receiptNumber, isFree, canTakeFree } =
                        paperAccessLabel(paper);
                      const canDl = canDownloadPaper(paper);
                      const isBusy = busyPaperId === paper.id;
                      const showFreeTag = canTakeFree || isFree;
                      const awaitingStaff = pendingConfirmation || legacyPending;

                      return (
                        <div key={paper.id} className="stuPaperCard">
                          <div className="stuPaperCardTop">
                            <div className="stuPaperCardMain">
                              <div className="stuPaperIcon">📄</div>
                              <div>
                                <h3>{paper.title}</h3>
                                <div className="stuPaperMeta">
                                  {paper.level === "OL" ? "O/L" : "A/L"} ICT • {paper.unit} • {paper.subject}
                                </div>
                                <div className="stuTagRow">
                                  {showFreeTag && <span className="stuTag free">Free first paper</span>}
                                  {paid && <span className="stuTag paid">Paid</span>}
                                  {pendingConfirmation && (
                                    <span className="stuTag confirm">Payment confirmation pending</span>
                                  )}
                                  {legacyPending && !pendingConfirmation && (
                                    <span className="stuTag pending">Payment request pending</span>
                                  )}
                                  {downloadSet.has(paper.id) && <span className="stuTag dl">Downloaded</span>}
                                </div>
                                {pendingConfirmation && receiptNumber && (
                                  <p className="stuPaperMeta" style={{ marginTop: 8 }}>
                                    Receipt <strong>{receiptNumber}</strong> — download unlocks after staff confirms.
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="stuPaperCardActions">
                              {canDl ? (
                                <button
                                  type="button"
                                  className="stuBtn primary"
                                  disabled={isBusy}
                                  onClick={() => void downloadPaper(paper)}
                                >
                                  {isBusy ? "…" : "Download paper"}
                                </button>
                              ) : awaitingStaff ? (
                                <p className="stuPaperMeta" style={{ margin: 0, maxWidth: 220 }}>
                                  {pendingConfirmation
                                    ? "Demo payment received. A teacher will verify and unlock this paper."
                                    : "Recorded as pending. Staff will confirm when they match your payment."}
                                </p>
                              ) : (
                                <button
                                  type="button"
                                  className="stuBtn primary"
                                  disabled={isBusy}
                                  onClick={() => setPayModalPaper(paper)}
                                >
                                  Pay to unlock
                                </button>
                              )}
                            </div>
                          </div>
                          {(sub || (!sub && canDl)) && (
                            <div className="stuPaperCardSub">
                              {!sub && canDl && (
                                <label className="stuBtn secondary" style={{ width: "fit-content", cursor: "pointer" }}>
                                  {isBusy ? "Uploading…" : "Upload answers"}
                                  <input
                                    type="file"
                                    accept=".pdf,.png,.jpg,.jpeg"
                                    hidden
                                    disabled={isBusy}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) void uploadAnswer(paper.id, f);
                                      e.currentTarget.value = "";
                                    }}
                                  />
                                </label>
                              )}
                              {sub && (
                                <div className="stuBtnRow">
                                  <a className="stuBtn secondary" href={sub.answerPath} target="_blank" rel="noreferrer">
                                    Your upload
                                  </a>
                                  {sub.correctedPath ? (
                                    <a className="stuBtn primary" href={sub.correctedPath} target="_blank" rel="noreferrer">
                                      Corrected file
                                    </a>
                                  ) : (
                                    <span className="stuPaperMeta">Waiting for teacher correction.</span>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="stuInstructors">
                    <div className="stuSectionTitle" style={{ marginBottom: 12 }}>
                      <span>Teachers</span>
                      <button type="button" className="linkish" onClick={() => setNav("messages")}>
                        Message
                      </button>
                    </div>
                    <div className="stuInstructorAvatars">
                      {admins.length === 0 ? (
                        <span className="stuPaperMeta">Staff accounts appear here when available.</span>
                      ) : (
                        admins.slice(0, 5).map((a, i) => (
                          <div key={a.id} className="stuInstAvatar" title={a.fullName} style={{ zIndex: 5 - i }}>
                            {a.fullName
                              .split(" ")
                              .map((x) => x[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="stuSectionTitle">
                    <span>Notices</span>
                  </div>
                  <div className="stuNoticeList">
                    <div className="stuNoticeCard">
                      <h4>Free paper rule</h4>
                      <p>
                        Downloading a paper for the first time uses your one free paper for that title. Further papers
                        need payment confirmation from staff.
                      </p>
                    </div>
                    <div className="stuNoticeCard">
                      <h4>Submissions</h4>
                      <p>Upload answers as PDF or images after you download the paper. You will be notified when marked scripts are ready.</p>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {nav === "payment" && (
            <>
              <div className="stuSectionTitle">
                <span>Payment information</span>
              </div>
              <div className="stuFinanceRow">
                <div className="stuFinCard">
                  <div className="stuFinIcon">🧾</div>
                  <div className="stuFinAmt">Rs. {lockedPayable.toLocaleString()}</div>
                  <div className="stuFinLabel">Estimated payable (locked papers × price)</div>
                </div>
                <div className="stuFinCard highlight">
                  <div className="stuFinIcon">✓</div>
                  <div className="stuFinAmt">Rs. {paidTotal.toLocaleString()}</div>
                  <div className="stuFinLabel">Total marked as paid</div>
                </div>
                <div className="stuFinCard">
                  <div className="stuFinIcon">⏳</div>
                  <div className="stuFinAmt">Rs. {pendingTotal.toLocaleString()}</div>
                  <div className="stuFinLabel">Awaiting staff confirmation</div>
                </div>
              </div>

              <div className="stuPaperCard" style={{ background: "#fff", marginBottom: 20 }}>
                <div>
                  <h3 style={{ margin: "0 0 10px" }}>Bank transfer details</h3>
                  <div className="stuPaperMeta" style={{ fontSize: 14, lineHeight: 1.6 }}>
                    <div>
                      <b>Bank:</b> {settings?.bankName || "—"}
                    </div>
                    <div>
                      <b>Branch:</b> {settings?.bankBranch || "—"}
                    </div>
                    <div>
                      <b>Account name:</b> {settings?.accountName || "—"}
                    </div>
                    <div>
                      <b>Account number:</b> {settings?.accountNumber || "—"}
                    </div>
                  </div>
                  <div style={{ marginTop: 14 }}>
                    <button type="button" className="stuBtn primary" onClick={openPaymentPortal}>
                      Open payment portal
                    </button>
                  </div>
                  <p className="stuPaperMeta" style={{ marginTop: 12 }}>
                    Use <strong>Pay to unlock</strong> on the Dashboard for the demo gateway (receipt + teacher emails when{" "}
                    <code>SMTP_*</code> is set). Bank fields are optional for manual transfers. External link:{" "}
                    <code>PAYMENT_PORTAL_URL</code>.
                  </p>
                </div>
              </div>

              <div className="stuSectionTitle">
                <span>Payment history</span>
              </div>
              <table className="stuTable">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Paper</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ color: "#6b6280" }}>
                        No purchase records yet.
                      </td>
                    </tr>
                  )}
                  {purchases.map((p) => (
                    <tr key={p.id}>
                      <td>{new Date(p.createdAt).toLocaleString()}</td>
                      <td>{p.paper.title}</td>
                      <td>Rs. {p.amountLkr.toLocaleString()}</td>
                      <td>
                        {p.status === "PENDING_CONFIRMATION"
                          ? "Confirmation pending"
                          : p.status === "PENDING"
                            ? "Request pending"
                            : p.status}
                        {p.receiptNumber && (
                          <div className="stuPaperMeta" style={{ marginTop: 4 }}>
                            {p.receiptNumber}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {nav === "courses" && (
            <>
              <div className="stuSectionTitle">
                <span>Your courses & papers</span>
                <div className="row" style={{ gap: 8 }}>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value as "" | "OL" | "AL")}
                    aria-label="Level filter"
                    style={{ borderRadius: 12, padding: "8px 12px", border: "1px solid rgba(109,40,217,0.2)" }}
                  >
                    <option value="">All levels</option>
                    <option value="OL">O/L ICT</option>
                    <option value="AL">A/L ICT</option>
                  </select>
                </div>
              </div>
              <div className="stuCourseGrid">
                {filteredCourses.length === 0 && <div className="muted">No downloaded or paid papers yet.</div>}
                {filteredCourses.map((paper) => {
                  const paid = purchaseByPaper.get(paper.id)?.status === "PAID";
                  const isFree = freePaperId === paper.id;
                  const dl = downloadSet.has(paper.id);
                  return (
                    <div key={paper.id} className="stuPaperCard">
                      <div className="stuPaperCardTop">
                        <div className="stuPaperCardMain">
                          <div className="stuPaperIcon">💻</div>
                          <div>
                            <h3>{paper.title}</h3>
                            <div className="stuPaperMeta">
                              {paper.level === "OL" ? "O/L" : "A/L"} • {paper.unit}
                            </div>
                            <div className="stuTagRow">
                              {paid && <span className="stuTag paid">Paid</span>}
                              {isFree && <span className="stuTag free">Free paper</span>}
                              {dl && <span className="stuTag dl">Downloaded</span>}
                            </div>
                          </div>
                        </div>
                        <div className="stuPaperCardActions">
                          <button
                            type="button"
                            className="stuBtn secondary"
                            disabled={busyPaperId === paper.id}
                            onClick={() => void downloadPaper(paper)}
                          >
                            Download again
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {nav === "results" && (
            <>
              <div className="stuSectionTitle">
                <span>Results & progress</span>
              </div>
              <div className="stuCourseGrid">
                {submissions.length === 0 && <div className="muted">No submissions yet—upload answers from the dashboard.</div>}
                {submissions.map((sub) => {
                  const pct = resultPercent(sub);
                  return (
                    <div key={sub.id} className="stuPaperCard" style={{ background: "#fff" }}>
                      <div className="stuPaperCardMain">
                        <div className="stuPaperIcon">📊</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <h3>{sub.paper.title}</h3>
                          <div className="stuPaperMeta">
                            {sub.paper.level === "OL" ? "O/L" : "A/L"} • {sub.paper.unit}
                          </div>
                          <div style={{ marginTop: 10 }}>
                            <div className="stuPaperMeta">{resultLabel(sub)}</div>
                            <div className="stuProgressWrap">
                              <div className="stuProgressBar" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </div>
                      </div>
                      {sub.correctedPath && (
                        <a className="stuBtn primary" href={sub.correctedPath} target="_blank" rel="noreferrer">
                          Download result
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {nav === "feedback" && (
            <>
              <div className="stuSectionTitle">
                <span>Teacher feedback</span>
              </div>
              <div className="stuNoticeList">
                {submissions.filter((s) => s.feedbackNote || s.status === "CORRECTED").length === 0 && (
                  <div className="muted">No feedback yet. Teachers add notes when they upload corrected work.</div>
                )}
                {submissions.map((sub) => (
                  <div key={sub.id} className="stuNoticeCard">
                    <h4>{sub.paper.title}</h4>
                    <p className="stuPaperMeta">
                      {sub.paper.level} • {sub.paper.unit}
                    </p>
                    {sub.feedbackNote ? (
                      <p>{sub.feedbackNote}</p>
                    ) : sub.status === "CORRECTED" ? (
                      <p>Your paper was corrected. Open the corrected file for full details.</p>
                    ) : (
                      <p className="muted">No written feedback for this paper yet.</p>
                    )}
                    {sub.correctedPath && (
                      <a href={sub.correctedPath} className="stuLink" target="_blank" rel="noreferrer">
                        See corrected file
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {nav === "messages" && (
            <>
              <div className="stuSectionTitle">
                <span>Message to teacher</span>
              </div>
              {admins.length === 0 ? (
                <div className="stuPaperCard" style={{ background: "#fff" }}>
                  <p>There are no approved teacher accounts in the system yet. Your coordinator can approve admins in the admin panel.</p>
                </div>
              ) : (
                <>
                  <div className="stuMsgThread">
                    {messages.length === 0 && <div className="muted">No messages yet. Say hello below.</div>}
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`stuMsgBubble ${m.fromStudent ? "student" : "staff"}`}
                      >
                        <div>{m.body}</div>
                        <div className="stuMsgMeta">
                          {m.fromStudent
                            ? "You"
                            : m.admin?.fullName || "Teacher"}{" "}
                          · {new Date(m.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="stuField">
                    <label htmlFor="msg-teacher">Send to</label>
                    <select
                      id="msg-teacher"
                      value={msgAdminId}
                      onChange={(e) => setMsgAdminId(e.target.value)}
                    >
                      {admins.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="stuField">
                    <label htmlFor="msg-body">Message</label>
                    <textarea
                      id="msg-body"
                      rows={4}
                      value={msgBody}
                      onChange={(e) => setMsgBody(e.target.value)}
                      placeholder="Ask a question or share an update…"
                    />
                  </div>
                  <button type="button" className="stuBtn primary" disabled={msgBusy} onClick={() => void sendMessage()}>
                    {msgBusy ? "Sending…" : "Send message"}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {payModalPaper && (
        <div
          className="stuPayModalOverlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPayModalPaper(null);
          }}
        >
          <div className="stuPayModal">
            <h3 id="pay-modal-title">Demo payment checkout</h3>
            <p>
              <strong>{payModalPaper.title}</strong>
              <br />
              Amount: Rs. {paperPrice.toLocaleString()}
              <br />
              <br />
              This simulates a real payment gateway. After you confirm, a receipt is generated and emailed to you (when
              SMTP is configured). Teachers receive the receipt and must approve the payment before you can download the
              paper.
            </p>
            <div className="stuPayModalActions">
              <button
                type="button"
                className="stuBtn secondary"
                disabled={busyPaperId === payModalPaper.id}
                onClick={() => setPayModalPaper(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="stuBtn primary"
                disabled={busyPaperId === payModalPaper.id}
                onClick={() => void completeDummyPay()}
              >
                {busyPaperId === payModalPaper.id ? "Processing…" : "Complete payment (demo)"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
