const express = require("express");
const { z } = require("zod");
const { prisma } = require("../db");
const { requireAuth, requireStudent, requireAdmin } = require("../auth");
const { sendMail } = require("../mail");

const router = express.Router();

function receiptNumber() {
  return `RCP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

router.get("/me", requireAuth, requireStudent, async (req, res) => {
  const purchases = await prisma.purchase.findMany({
    where: { userId: req.auth.userId },
    include: { paper: true },
    orderBy: { createdAt: "desc" },
  });
  return res.json({ purchases });
});

/**
 * Demo gateway: records payment as awaiting staff confirmation, emails receipt to student
 * and notifies approved admins. Download stays locked until staff marks PAID.
 */
router.post("/dummy-pay", requireAuth, requireStudent, async (req, res) => {
  const schema = z.object({ paperId: z.string().min(1) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const { paperId } = parsed.data;
  const userId = req.auth.userId;
  const amountLkr = Number.parseInt(process.env.PAPER_PRICE_LKR || "2000", 10);

  const [paper, user, existingPaid] = await Promise.all([
    prisma.paper.findUnique({ where: { id: paperId } }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { fullName: true, email: true, freePaperId: true },
    }),
    prisma.purchase.findFirst({
      where: { userId, paperId, status: "PAID" },
      select: { id: true },
    }),
  ]);

  if (!paper) return res.status(404).json({ error: "Paper not found" });
  if (!user) return res.status(404).json({ error: "User not found" });
  if (existingPaid) return res.status(400).json({ error: "This paper is already paid and unlocked." });

  if (!user.freePaperId) {
    return res.status(400).json({
      error: "Use your one free paper download first. Payment applies to additional papers after that.",
    });
  }

  if (user.freePaperId === paperId) {
    return res.status(400).json({ error: "This paper is your complimentary paper — no payment needed." });
  }

  const existing = await prisma.purchase.findUnique({
    where: { userId_paperId: { userId, paperId } },
  });

  if (existing?.status === "PENDING_CONFIRMATION") {
    return res.status(400).json({
      error: "Payment confirmation is already pending for this paper. Staff will verify soon.",
    });
  }

  const rcp = receiptNumber();
  const gatewayPaidAt = new Date();
  const receiptSnapshot = JSON.stringify({
    receiptNumber: rcp,
    paperId: paper.id,
    paperTitle: paper.title,
    level: paper.level,
    unit: paper.unit,
    amountLkr,
    currency: "LKR",
    studentName: user.fullName,
    studentEmail: user.email,
    paidAt: gatewayPaidAt.toISOString(),
    gateway: "DUMMY_DEMO",
    note: "This is a simulated payment for development. Replace with a real gateway later.",
  });

  const purchase = await prisma.purchase.upsert({
    where: { userId_paperId: { userId, paperId } },
    create: {
      userId,
      paperId,
      amountLkr,
      status: "PENDING_CONFIRMATION",
      receiptNumber: rcp,
      gatewayPaidAt,
      receiptSnapshot,
    },
    update: {
      amountLkr,
      status: "PENDING_CONFIRMATION",
      receiptNumber: rcp,
      gatewayPaidAt,
      receiptSnapshot,
    },
  });

  const studentBody = `Hi ${user.fullName},

Thank you. Your demo payment was recorded successfully.

Receipt: ${rcp}
Paper: ${paper.title} (${paper.level} • ${paper.unit})
Amount: Rs. ${amountLkr}

Your access will unlock after a teacher confirms this payment in the admin portal.
If SMTP is configured, this receipt was sent to your email; you can also find the receipt number in your dashboard.

— Revision Portal`;

  const adminBody = `Pending payment confirmation (demo gateway)

Receipt: ${rcp}
Student: ${user.fullName} <${user.email}>
Paper: ${paper.title} (${paper.level} • ${paper.subject} • ${paper.unit})
Amount: Rs. ${amountLkr}
Recorded at: ${gatewayPaidAt.toISOString()}

Please open Admin → Purchases and mark this purchase as PAID after you verify the payment.

Full snapshot:
${receiptSnapshot}

— Revision Portal`;

  await sendMail({
    to: user.email,
    subject: `Payment receipt ${rcp} — Revision Portal`,
    text: studentBody,
  });

  const admins = await prisma.admin.findMany({
    where: { status: "APPROVED" },
    select: { email: true },
  });

  await Promise.all(
    admins.map((a) =>
      sendMail({
        to: a.email,
        subject: `[Action required] Confirm payment ${rcp}`,
        text: adminBody,
      }),
    ),
  );

  const extra = process.env.ADMIN_NOTIFY_EMAIL;
  if (extra && !admins.some((a) => a.email === extra)) {
    await sendMail({
      to: extra,
      subject: `[Action required] Confirm payment ${rcp}`,
      text: adminBody,
    });
  }

  return res.json({
    purchase,
    receiptNumber: rcp,
    message:
      "Demo payment complete. Receipt emailed (if SMTP is set). A teacher must confirm before you can download.",
  });
});

/** Legacy: manual “request” without gateway — still creates PENDING for bank-transfer workflows */
router.post("/", requireAuth, requireStudent, async (req, res) => {
  const schema = z.object({ paperId: z.string().min(1) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const amountLkr = Number.parseInt(process.env.PAPER_PRICE_LKR || "2000", 10);

  const purchase = await prisma.purchase.upsert({
    where: { userId_paperId: { userId: req.auth.userId, paperId: parsed.data.paperId } },
    update: {},
    create: {
      userId: req.auth.userId,
      paperId: parsed.data.paperId,
      amountLkr,
      status: "PENDING",
    },
  });

  return res.json({ purchase });
});

router.get("/admin", requireAuth, requireAdmin, async (_req, res) => {
  const purchases = await prisma.purchase.findMany({
    include: { user: { select: { id: true, fullName: true, email: true } }, paper: true },
    orderBy: { createdAt: "desc" },
  });
  return res.json({ purchases });
});

router.post("/admin/:id/mark-paid", requireAuth, requireAdmin, async (req, res) => {
  const existing = await prisma.purchase.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: "Purchase not found" });
  if (existing.status === "PAID") return res.json({ purchase: existing });

  if (existing.status !== "PENDING" && existing.status !== "PENDING_CONFIRMATION") {
    return res.status(400).json({ error: "Only pending purchases can be marked paid." });
  }

  const purchase = await prisma.purchase.update({
    where: { id: req.params.id },
    data: { status: "PAID" },
  });
  return res.json({ purchase });
});

module.exports = { purchasesRouter: router };
