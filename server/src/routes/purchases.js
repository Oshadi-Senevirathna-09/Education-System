const express = require("express");
const { z } = require("zod");
const { prisma } = require("../db");
const { requireAuth, requireStudent, requireAdmin } = require("../auth");

const router = express.Router();

router.get("/me", requireAuth, requireStudent, async (req, res) => {
  const purchases = await prisma.purchase.findMany({
    where: { userId: req.auth.userId },
    include: { paper: true },
    orderBy: { createdAt: "desc" },
  });
  return res.json({ purchases });
});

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
  const purchase = await prisma.purchase.update({
    where: { id: req.params.id },
    data: { status: "PAID" },
  });
  return res.json({ purchase });
});

module.exports = { purchasesRouter: router };

