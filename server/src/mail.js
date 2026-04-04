/**
 * Transactional email. If SMTP env vars are missing, logs and no-ops.
 */
async function sendMail({ to, subject, text }) {
  const nodemailer = require("nodemailer");
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  if (!host || !port || !user || !pass || !from) {
    // eslint-disable-next-line no-console
    console.warn("[mail] SMTP not configured; skipping email to", to);
    return false;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({ from, to, subject, text });
  return true;
}

module.exports = { sendMail };
