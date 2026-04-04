const express = require("express");
const { z } = require("zod");
const { prisma } = require("../db");
const { requireAuth, requireStudent, requireAdmin } = require("../auth");

const router = express.Router();

router.get("/me", requireAuth, requireStudent, async (req, res) => {
  const messages = await prisma.studentMessage.findMany({
    where: { studentId: req.auth.userId },
    orderBy: { createdAt: "asc" },
    include: { admin: { select: { id: true, fullName: true } } },
  });
  return res.json({ messages });
});

router.post("/me", requireAuth, requireStudent, async (req, res) => {
  const schema = z.object({
    body: z.string().min(1).max(8000),
    adminId: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const admin = await prisma.admin.findFirst({
    where: { id: parsed.data.adminId, status: "APPROVED" },
    select: { id: true },
  });
  if (!admin) return res.status(400).json({ error: "Invalid teacher" });

  const message = await prisma.studentMessage.create({
    data: {
      studentId: req.auth.userId,
      adminId: admin.id,
      fromStudent: true,
      body: parsed.data.body,
    },
    include: { admin: { select: { id: true, fullName: true } } },
  });

  return res.json({ message });
});

router.get("/admin/thread/:studentId", requireAuth, requireAdmin, async (req, res) => {
  const student = await prisma.user.findUnique({
    where: { id: req.params.studentId },
    select: { id: true, fullName: true, email: true },
  });
  if (!student) return res.status(404).json({ error: "Student not found" });

  const messages = await prisma.studentMessage.findMany({
    where: { studentId: student.id },
    orderBy: { createdAt: "asc" },
    include: { admin: { select: { id: true, fullName: true } } },
  });

  return res.json({ student, messages });
});

router.post("/admin/thread/:studentId", requireAuth, requireAdmin, async (req, res) => {
  const schema = z.object({ body: z.string().min(1).max(8000) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const student = await prisma.user.findUnique({ where: { id: req.params.studentId } });
  if (!student) return res.status(404).json({ error: "Student not found" });

  const adminId = req.auth.adminId || null;

  const message = await prisma.studentMessage.create({
    data: {
      studentId: student.id,
      adminId,
      fromStudent: false,
      body: parsed.data.body,
    },
    include: { admin: { select: { id: true, fullName: true } } },
  });

  return res.json({ message });
});

router.get("/admin/inbox", requireAuth, requireAdmin, async (_req, res) => {
  const recent = await prisma.studentMessage.findMany({
    where: { fromStudent: true },
    orderBy: { createdAt: "desc" },
    include: {
      student: { select: { id: true, fullName: true, email: true } },
      admin: { select: { id: true, fullName: true } },
    },
  });
  const seen = new Set();
  const threads = recent.filter((m) => {
    if (seen.has(m.studentId)) return false;
    seen.add(m.studentId);
    return true;
  });
  return res.json({ threads });
});

module.exports = { messagesRouter: router };
