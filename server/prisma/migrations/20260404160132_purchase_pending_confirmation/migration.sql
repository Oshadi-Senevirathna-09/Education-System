-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN "gatewayPaidAt" DATETIME;
ALTER TABLE "Purchase" ADD COLUMN "receiptNumber" TEXT;
ALTER TABLE "Purchase" ADD COLUMN "receiptSnapshot" TEXT;
