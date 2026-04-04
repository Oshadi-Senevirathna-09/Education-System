const { prisma } = require("./db");

/**
 * Whether a student may download (or has already claimed) a paper PDF.
 * claimFree: true when this download will consume their one free paper slot.
 */
async function getStudentPaperDownloadAccess(userId, paperId) {
  const [user, paid] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { freePaperId: true, freePaperUsed: true },
    }),
    prisma.purchase.findFirst({
      where: { userId, paperId, status: "PAID" },
      select: { id: true },
    }),
  ]);

  if (!user) return { allow: false, reason: "User not found" };
  if (paid) return { allow: true, claimFree: false };
  if (user.freePaperId === paperId) return { allow: true, claimFree: false };
  if (!user.freePaperId) return { allow: true, claimFree: true };
  return { allow: false, reason: "Payment required" };
}

/** Submit answers / use paper workflow: paid, or this paper is their free one. */
async function getStudentPaperSubmitAccess(userId, paperId) {
  const [paid, user] = await Promise.all([
    prisma.purchase.findFirst({
      where: { userId, paperId, status: "PAID" },
      select: { id: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { freePaperId: true },
    }),
  ]);

  if (!user) return { ok: false, reason: "User not found" };
  if (paid) return { ok: true };
  if (user.freePaperId === paperId) return { ok: true };
  return { ok: false, reason: "Payment required" };
}

module.exports = { getStudentPaperDownloadAccess, getStudentPaperSubmitAccess };
