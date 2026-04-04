const express = require("express");

const router = express.Router();

router.get("/public", (_req, res) => {
  const paperPriceLkr = Number.parseInt(process.env.PAPER_PRICE_LKR || "2000", 10);
  return res.json({
    bankName: process.env.BANK_NAME || "",
    bankBranch: process.env.BANK_BRANCH || "",
    accountName: process.env.BANK_ACCOUNT_NAME || "",
    accountNumber: process.env.BANK_ACCOUNT_NUMBER || "",
    paymentPortalUrl: process.env.PAYMENT_PORTAL_URL || "",
    paperPriceLkr: Number.isFinite(paperPriceLkr) ? paperPriceLkr : 2000,
  });
});

module.exports = { settingsRouter: router };
