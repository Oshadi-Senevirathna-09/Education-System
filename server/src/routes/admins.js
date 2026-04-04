const express = require("express");
const { prisma } = require("../db");
const { requireAuth, requireStudent } = require("../auth");

const router = express.Router();

/** Approved staff accounts students can message (DB admins only). */
router.get("/for-messaging", requireAuth, requireStudent, async (_req, res) => {
  const admins = await prisma.admin.findMany({
    where: { status: "APPROVED" },
    select: { id: true, fullName: true },
    orderBy: { fullName: "asc" },
  });
  return res.json({ admins });
});

module.exports = { adminsRouter: router };
