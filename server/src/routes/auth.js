const express = require("express");
const bcrypt = require("bcrypt");
const { z } = require("zod");
const { prisma } = require("../db");
const {
  signAdminToken,
  signHeadAdminToken,
  signUserToken,
  requireAuth,
  requireHeadAdmin,
} = require("../auth");

const router = express.Router();

router.post("/student/register", async (req, res) => {
  const schema = z.object({
    fullName: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(6),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const { fullName, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: "Email already used" });

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { fullName, email, passwordHash },
    select: { id: true, fullName: true, email: true, freePaperUsed: true },
  });

  const token = signUserToken(user);
  return res.json({ token, user });
});

router.post("/student/login", async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = signUserToken(user);
  return res.json({
    token,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      freePaperUsed: user.freePaperUsed,
    },
  });
});

router.post("/admin/login", async (req, res) => {
  const schema = z.object({
    username: z.string().min(1),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const { username, password } = parsed.data;
  const admin = await prisma.admin.findUnique({ where: { username } });
  if (admin) {
    if (admin.status !== "APPROVED") {
      return res.status(403).json({
        error:
          admin.status === "PENDING"
            ? "Admin account pending approval"
            : "Admin account not approved",
      });
    }
    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = signAdminToken();
    return res.json({ token });
  }

  // Backward compatibility: allow built-in env admin credentials.
  if (
    username === process.env.ADMIN_USERNAME &&
    password === process.env.ADMIN_PASSWORD
  ) {
    const token = signHeadAdminToken();
    return res.json({ token });
  }

  return res.status(401).json({ error: "Invalid credentials" });
});

router.post("/admin/register", async (req, res) => {
  const schema = z.object({
    fullName: z.string().min(2),
    email: z.string().email(),
    username: z.string().min(3),
    password: z.string().min(6),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const { fullName, email, username, password } = parsed.data;
  const existing = await prisma.admin.findFirst({
    where: { OR: [{ username }, { email }] },
  });
  if (existing) {
    return res
      .status(409)
      .json({ error: "Username or email already used" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.admin.create({
    data: { fullName, email, username, passwordHash, status: "PENDING" },
  });

  return res.json({
    ok: true,
    message: "Admin account created. Awaiting head admin approval.",
  });
});

router.get("/me", requireAuth, async (req, res) => {
  if (req.auth.type === "admin")
    return res.json({ type: "admin", role: req.auth.role || "admin" });

  const user = await prisma.user.findUnique({
    where: { id: req.auth.userId },
    select: { id: true, fullName: true, email: true, freePaperUsed: true },
  });
  if (!user) return res.status(401).json({ error: "User not found" });
  return res.json({ type: "student", user });
});

router.get("/admin/pending", requireAuth, requireHeadAdmin, async (_req, res) => {
  const pending = await prisma.admin.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: { id: true, fullName: true, email: true, username: true, createdAt: true, status: true },
  });
  return res.json({ admins: pending });
});

async function sendEmail({ to, subject, text }) {
  const nodemailer = require("nodemailer");
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  if (!host || !port || !user || !pass || !from) {
    // eslint-disable-next-line no-console
    console.warn("SMTP not configured; skipping email to", to);
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({ from, to, subject, text });
}

router.post(
  "/admin/:adminId/approve",
  requireAuth,
  requireHeadAdmin,
  async (req, res) => {
    const adminId = String(req.params.adminId || "");
    const admin = await prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin) return res.status(404).json({ error: "Admin not found" });
    if (admin.status === "APPROVED")
      return res.json({ ok: true, status: "APPROVED" });

    const updated = await prisma.admin.update({
      where: { id: adminId },
      data: { status: "APPROVED", approvedAt: new Date(), rejectedAt: null },
      select: { id: true, email: true, fullName: true, username: true, status: true },
    });

    await sendEmail({
      to: updated.email,
      subject: "Admin account approved",
      text: `Hi ${updated.fullName},\n\nYour admin account (${updated.username}) has been approved. You can now log in to the system.\n\nThank you.`,
    });

    return res.json({ ok: true, admin: updated });
  },
);

router.post(
  "/admin/:adminId/reject",
  requireAuth,
  requireHeadAdmin,
  async (req, res) => {
    const adminId = String(req.params.adminId || "");
    const admin = await prisma.admin.findUnique({ where: { id: adminId } });
    if (!admin) return res.status(404).json({ error: "Admin not found" });

    const updated = await prisma.admin.update({
      where: { id: adminId },
      data: { status: "REJECTED", rejectedAt: new Date(), approvedAt: null },
      select: { id: true, email: true, fullName: true, username: true, status: true },
    });

    await sendEmail({
      to: updated.email,
      subject: "Admin account rejected",
      text: `Hi ${updated.fullName},\n\nYour admin account request (${updated.username}) was rejected.\n\nIf you believe this is a mistake, please contact the head admin.`,
    });

    return res.json({ ok: true, admin: updated });
  },
);

module.exports = { authRouter: router };

