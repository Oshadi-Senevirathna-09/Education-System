require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");

const { authRouter } = require("./routes/auth");
const { papersRouter } = require("./routes/papers");
const { purchasesRouter } = require("./routes/purchases");
const { submissionsRouter } = require("./routes/submissions");

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "5mb" }));

app.use(
  "/uploads",
  express.static(path.join(process.cwd(), "uploads"), {
    fallthrough: false,
  }),
);

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.use("/api/auth", authRouter);
app.use("/api/papers", papersRouter);
app.use("/api/purchases", purchasesRouter);
app.use("/api/submissions", submissionsRouter);

app.use((err, _req, res, _next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  return res.status(500).json({ error: "Server error" });
});

const port = Number.parseInt(process.env.PORT || "4000", 10);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`API running on http://localhost:${port}`);
});

