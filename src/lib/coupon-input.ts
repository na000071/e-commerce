import { z } from "zod";

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.")
  .refine((value) => !Number.isNaN(Date.parse(value)), "Choose a date.")
  .nullable();
const limit = z.int("Enter a whole number.").min(1, "Enter 1 or more, or leave it empty.").max(1_000_000).nullable();

export const couponInput = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9-]{2,29}$/, "Use 3 to 30 letters, numbers or hyphens."),
    type: z.enum(["PERCENT", "FIXED_AMOUNT"]),
    percentOff: z.int("Enter a whole number.").min(1, "Enter 1 to 100.").max(100, "Enter 1 to 100.").nullable(),
    amountOffCents: z.int("Enter an amount such as 10.00.").min(1, "Enter an amount above zero.").max(10_000_000).nullable(),
    minSubtotalCents: z.int("Enter an amount such as 50.00.").min(0).max(10_000_000).default(0),
    /** Whole days in the shop's time zone. The last day is included. */
    firstDay: day,
    lastDay: day,
    maxRedemptions: limit,
    maxPerCustomer: limit,
    isActive: z.boolean(),
  })
  .superRefine((coupon, context) => {
    const problem = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
    if (coupon.type === "PERCENT" && coupon.percentOff === null) problem("percentOff", "Enter 1 to 100.");
    if (coupon.type === "FIXED_AMOUNT" && coupon.amountOffCents === null) {
      problem("amountOffCents", "Enter an amount such as 10.00.");
    }
    if (coupon.firstDay && coupon.lastDay && coupon.lastDay < coupon.firstDay) {
      problem("lastDay", "Choose a day after the first one.");
    }
  });

export type CouponInput = z.input<typeof couponInput>;
