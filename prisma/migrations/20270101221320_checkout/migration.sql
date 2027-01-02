-- AlterTable
ALTER TABLE "CheckoutAttempt" ADD COLUMN     "guestTokenHash" TEXT;

-- CreateIndex
CREATE INDEX "CheckoutAttempt_guestTokenHash_idx" ON "CheckoutAttempt"("guestTokenHash");

-- Order numbers customers see start at 1001.
ALTER SEQUENCE "Order_number_seq" RESTART WITH 1001;
