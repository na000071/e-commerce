import { z } from "zod";

/** Rules for what administrators can do to an order. */

export const shipmentInput = z.object({
  carrier: z.string().trim().min(1, "Enter who is delivering it.").max(60),
  trackingNumber: z
    .string()
    .trim()
    .max(60)
    .transform((value) => value || null),
});

export const refundInput = z.object({
  amountCents: z.int("Enter an amount such as 18.50.").min(1, "Enter an amount above zero."),
  reason: z.string().trim().max(200).default(""),
  /** What was already refunded when the form was opened, so an old page cannot refund twice. */
  seenRefundedCents: z.int().min(0),
  /** New each time the form is opened. Stripe refuses to act twice on the same one. */
  requestId: z.uuid(),
});

export type ShipmentInput = z.input<typeof shipmentInput>;
export type RefundInput = z.input<typeof refundInput>;
