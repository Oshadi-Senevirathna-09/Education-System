const express = require("express");
const path = require("path");
const multer = require("multer");
const { z } = require("zod");
const { prisma } = require("../db");
const { requireAuth, requireAdmin } = require("../auth");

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

