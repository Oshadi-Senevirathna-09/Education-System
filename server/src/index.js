require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");

const { authRouter } = require("./routes/auth");
const { papersRouter } = require("./routes/papers");
const { purchasesRouter } = require("./routes/purchases");
const { submissionsRouter } = require("./routes/submissions");
const { settingsRouter } = require("./routes/settings");
const { messagesRouter } = require("./routes/messages");
const { adminsRouter } = require("./routes/admins");

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "5mb" }));

const uploadsRoot = path.join(process.cwd(), "uploads");
app.use("/uploads/answers", express.static(path.join(uploadsRoot, "answers")));
app.use("/uploads/corrected", express.static(path.join(uploadsRoot, "corrected")));

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.use("/api/auth", authRouter);
app.use("/api/papers", papersRouter);
app.use("/api/purchases", purchasesRouter);
app.use("/api/submissions", submissionsRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/messages", messagesRouter);
app.use("/api/admins", adminsRouter);

app.use((err, _req, res, _next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  if (err && err.code === "P2021") {
    return res.status(503).json({
      error:
        "Database is out of date. Run: npx prisma migrate deploy (then restart the API).",
    });
  }
  return res.status(500).json({ error: "Server error" });
});

const port = Number.parseInt(process.env.PORT || "4000", 10);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`API running on http://localhost:${port}`);
});

