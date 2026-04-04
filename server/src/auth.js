const jwt = require("jsonwebtoken");

function signUserToken(user) {
  return jwt.sign(
    { type: "student", userId: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
}

function signAdminToken(payload = {}) {
  return jwt.sign(
    {
      type: "admin",
      role: payload.role || "admin",
      adminId: payload.adminId || null,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
}

function signHeadAdminToken() {
  return jwt.sign({ type: "admin", role: "head" }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.auth = payload;
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

function requireStudent(req, res, next) {
  if (!req.auth) return res.status(401).json({ error: "Missing token" });
  if (req.auth.type !== "student")
    return res.status(403).json({ error: "Student only" });
  if (!req.auth.userId)
    return res.status(401).json({ error: "Invalid student token" });
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.auth) return res.status(401).json({ error: "Missing token" });
  if (req.auth.type !== "admin")
    return res.status(403).json({ error: "Admin only" });
  return next();
}

function requireHeadAdmin(req, res, next) {
  if (!req.auth) return res.status(401).json({ error: "Missing token" });
  if (req.auth.type !== "admin" || req.auth.role !== "head")
    return res.status(403).json({ error: "Head admin only" });
  return next();
}

module.exports = {
  signUserToken,
  signAdminToken,
  signHeadAdminToken,
  requireAuth,
  requireStudent,
  requireAdmin,
  requireHeadAdmin,
};

