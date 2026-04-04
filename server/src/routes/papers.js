const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { z } = require("zod");
const { prisma } = require("../db");
const { requireAuth, requireAdmin, requireStudent } = require("../auth");
const { getStudentPaperDownloadAccess } = require("../paperAccess");

const router = express.Router();

const papersStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.join(process.cwd(), "uploads/papers")),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    cb(null, `${Date.now()}_${safe}`);
  },
});

const uploadPaper = multer({ storage: papersStorage });

router.get("/", requireAuth, async (req, res) => {
  const level = req.query.level;
  const subject = req.query.subject;
  const unit = req.query.unit;

  const where = {};
  if (level) where.level = level;
  if (subject) where.subject = subject;
  if (unit) where.unit = unit;

  const papers = await prisma.paper.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
  return res.json({ papers });
});

router.get("/my/downloads", requireAuth, requireStudent, async (req, res) => {
  const downloads = await prisma.paperDownload.findMany({
    where: { userId: req.auth.userId },
    select: { paperId: true, createdAt: true },
  });
  return res.json({ downloads });
});

router.get("/:id/download", requireAuth, async (req, res) => {
  const paper = await prisma.paper.findUnique({ where: { id: req.params.id } });
  if (!paper) return res.status(404).json({ error: "Paper not found" });

  const rel = paper.pdfPath.replace(/^\//, "");
  const abs = path.join(process.cwd(), rel);
  if (!fs.existsSync(abs)) return res.status(404).json({ error: "File missing" });

  if (req.auth.type === "admin") {
    return res.download(abs, `${paper.title}.pdf`);
  }

  if (req.auth.type !== "student")
    return res.status(403).json({ error: "Forbidden" });

  const userId = req.auth.userId;
  const access = await getStudentPaperDownloadAccess(userId, paper.id);
  if (!access.allow)
    return res.status(403).json({ error: access.reason || "No access" });

  if (access.claimFree) {
    await prisma.user.update({
      where: { id: userId },
      data: { freePaperId: paper.id, freePaperUsed: true },
    });
  }

  const alreadyDl = await prisma.paperDownload.findUnique({
    where: { userId_paperId: { userId, paperId: paper.id } },
  });
  if (!alreadyDl) {
    await prisma.paperDownload.create({ data: { userId, paperId: paper.id } });
  }

  return res.download(abs, `${paper.title}.pdf`);
});

router.get("/:id", requireAuth, async (req, res) => {
  const paper = await prisma.paper.findUnique({ where: { id: req.params.id } });
  if (!paper) return res.status(404).json({ error: "Paper not found" });
  return res.json({ paper });
});

router.post(
  "/",
  requireAuth,
  requireAdmin,
  uploadPaper.single("pdf"),
  async (req, res) => {
    const schema = z.object({
      level: z.enum(["OL", "AL"]),
      subject: z.string().min(1),
      unit: z.string().min(1),
      title: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json(parsed.error.flatten());
    if (!req.file) return res.status(400).json({ error: "Missing pdf file" });

    const paper = await prisma.paper.create({
      data: {
        ...parsed.data,
        pdfPath: `/uploads/papers/${req.file.filename}`,
      },
    });
    return res.json({ paper });
  },
);

module.exports = { papersRouter: router };

