import "server-only";
import Stripe from "stripe";
import type { RefundStatus } from "@/generated/prisma/client";
import { refundInput, type RefundInput } from "@/lib/order-input";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { audit } from "@/server/change";
import { db } from "@/server/db";
import { sendRefundNotice } from "@/server/email/order-emails";
import { AppError } from "@/server/errors";
import { parseInput } from "@/server/validation";
import { isCheckoutOpen, stripe } from "./stripe";
import { reportError } from "@/server/report-error";

/**
 * Stripe holds the truth about refunds and this database keeps a copy. So a refund made here and
 * one made on Stripe's own site are recorded in the same way, by syncRefunds.
 */

const statuses: Record<string, RefundStatus> = {
  succeeded: "SUCCEEDED",
  failed: "FAILED",
  canceled: "CANCELLED",
};

type Counted = { status: RefundStatus; amountCents: number };

/** Money returned or on its way back. Failed refunds stay with the shop. */
export const refundedCents = (refunds: Counted[]) =>
  refunds
    .filter(({ status }) => status === "SUCCEEDED" || status === "PENDING")
    .reduce((sum, { amountCents }) => sum + amountCents, 0);

export async function refundOrder(actor: Actor | null, orderId: string, input: RefundInput): Promise<void> {
  requireAdmin(actor);
  const { amountCents, reason, seenRefundedCents, requestId } = parseInput(refundInput, input);
  const payment = await db.payment.findFirst({ where: { orderId }, include: { refunds: true } });
  if (!payment) throw new AppError("CONFLICT", "This order has no payment to refund.");
  const refunded = refundedCents(payment.refunds);
  if (refunded !== seenRefundedCents) {
    throw new AppError("CONFLICT", "Another refund was made since you opened this page. Please check the order again.");
  }
  if (amountCents > payment.amountCents - refunded) {
    throw new AppError("INVALID", "Some details need correcting.", {
      amountCents: "This is more than what is left to refund.",
    });
  }
  await createRefund(actor, payment, amountCents, reason, `refund-${requestId}`);
}

/** The key makes repeats harmless: Stripe answers with the first refund instead of making another. */
export async function createRefund(
  actor: Actor,
  payment: { orderId: string; stripePaymentIntentId: string },
  amountCents: number,
  reason: string,
  idempotencyKey: string,
): Promise<void> {
  requireAdmin(actor);
  if (!isCheckoutOpen) throw new AppError("CONFLICT", "Stripe is not connected, so nothing can be refunded yet.");
  const { orderId, stripePaymentIntentId } = payment;
  try {
    await stripe().refunds.create(
      { payment_intent: stripePaymentIntentId, amount: amountCents, metadata: { reason } },
      { idempotencyKey },
    );
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripeInvalidRequestError)) throw error;
    reportError(`Stripe refused a refund for order ${orderId}`, error);
    await syncRefunds(stripePaymentIntentId);
    throw new AppError("CONFLICT", "Stripe did not accept this refund. Please look at the payment in Stripe.");
  }
  // Recorded first: the money is already on its way, whatever happens next.
  await audit(db, actor, "order.refund", "Order", orderId, { amountCents, reason });
  await syncRefunds(stripePaymentIntentId);
}

/** Copies every refund of a payment from Stripe. Safe to repeat. Ignores payments of other shops. */
export async function syncRefunds(stripePaymentIntentId: string): Promise<void> {
  const added = await db.$transaction(
    async (tx) => {
      // Waits for any other copy in progress, so an older answer never replaces a newer one.
      const [payment] = await tx.$queryRaw<{ id: string; amountCents: number }[]>`
        SELECT "id", "amountCents" FROM "Payment"
        WHERE "stripePaymentIntentId" = ${stripePaymentIntentId} FOR UPDATE`;
      if (!payment) return [];

      const known = await tx.refund.findMany({ where: { paymentId: payment.id } });
      const knownIds = new Set(known.map(({ stripeRefundId }) => stripeRefundId));
      const current = [];
      for await (const refund of stripe().refunds.list({ payment_intent: stripePaymentIntentId, limit: 100 })) {
        const status = statuses[refund.status ?? ""] ?? "PENDING";
        const details = { status, amountCents: refund.amount, reason: refund.metadata?.reason || refund.reason };
        current.push(
          await tx.refund.upsert({
            where: { stripeRefundId: refund.id },
            create: {
              ...details,
              paymentId: payment.id,
              stripeRefundId: refund.id,
              createdAt: new Date(refund.created * 1000),
            },
            update: details,
          }),
        );
      }

      const total = refundedCents(current);
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: total === 0 ? "SUCCEEDED" : total < payment.amountCents ? "PARTIALLY_REFUNDED" : "REFUNDED",
        },
      });
      return current.filter((refund) => !knownIds.has(refund.stripeRefundId) && refundedCents([refund]) > 0);
    },
    // Long enough for a slow answer from Stripe.
    { maxWait: 10_000, timeout: 65_000 },
  );
  for (const { id } of added) await sendRefundNotice(id);
}
