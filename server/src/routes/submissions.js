const express = require("express");
const path = require("path");
const multer = require("multer");
const { z } = require("zod");
const { prisma } = require("../db");
const { requireAuth, requireStudent, requireAdmin } = require("../auth");
const { getStudentPaperSubmitAccess } = require("../paperAccess");

const router = express.Router();

const answersStorage = multer.diskStorage({
  destination: (_req, _file, cb) =>
    cb(null, path.join(process.cwd(), "uploads/answers")),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});

const correctedStorage = multer.diskStorage({
  destination: (_req, _file, cb) =>
    cb(null, path.join(process.cwd(), "uploads/corrected")),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});

const uploadAnswer = multer({ storage: answersStorage });
const uploadCorrected = multer({ storage: correctedStorage });

async function checkPaperAccess({ userId, paperId }) {
  const access = await getStudentPaperSubmitAccess(userId, paperId);
  if (!access.ok) return { ok: false, reason: access.reason };
  return { ok: true, usedFree: false };
}

router.get("/me", requireAuth, requireStudent, async (req, res) => {
  const submissions = await prisma.submission.findMany({
    where: { userId: req.auth.userId },
    include: { paper: true },
    orderBy: { createdAt: "desc" },
  });
  return res.json({ submissions });
});

router.post(
  "/",
  requireAuth,
  requireStudent,
  uploadAnswer.single("answer"),
  async (req, res) => {
    const schema = z.object({ paperId: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json(parsed.error.flatten());
    if (!req.file) return res.status(400).json({ error: "Missing answer file" });

    const paper = await prisma.paper.findUnique({
      where: { id: parsed.data.paperId },
      select: { id: true },
    });
    if (!paper) return res.status(404).json({ error: "Paper not found" });

    const access = await checkPaperAccess({
      userId: req.auth.userId,
      paperId: parsed.data.paperId,
    });
    if (!access.ok) return res.status(402).json({ error: access.reason });

    const submission = await prisma.submission.create({
      data: {
        userId: req.auth.userId,
        paperId: parsed.data.paperId,
        answerPath: `/uploads/answers/${req.file.filename}`,
        status: "SUBMITTED",
      },
      include: { paper: true },
    });

    return res.json({ submission, usedFree: access.usedFree });
  },
);

router.get("/admin", requireAuth, requireAdmin, async (_req, res) => {
  const submissions = await prisma.submission.findMany({
    include: {
      user: { select: { id: true, fullName: true, email: true } },
      paper: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return res.json({ submissions });
});

router.post(
  "/admin/:id/upload-corrected",
  requireAuth,
  requireAdmin,
  uploadCorrected.single("corrected"),
  async (req, res) => {
    if (!req.file)
      return res.status(400).json({ error: "Missing corrected file" });

    const extra = z
      .object({
        feedbackNote: z.string().max(4000).optional(),
        scorePercent: z.coerce.number().int().min(0).max(100).optional(),
      })
      .safeParse({
        feedbackNote: req.body?.feedbackNote,
        scorePercent: req.body?.scorePercent,
      });

    const patch = extra.success ? extra.data : {};

    const submission = await prisma.submission.update({
      where: { id: req.params.id },
      data: {
        correctedPath: `/uploads/corrected/${req.file.filename}`,
        status: "CORRECTED",
        ...(patch.feedbackNote !== undefined ? { feedbackNote: patch.feedbackNote || null } : {}),
        ...(patch.scorePercent !== undefined ? { scorePercent: patch.scorePercent } : {}),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        paper: true,
      },
    });

    return res.json({ submission });
  },
);

module.exports = { submissionsRouter: router };

