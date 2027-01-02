import type { CouponType } from "@/generated/prisma/enums";
import { formatMoney } from "@/lib/money";

export type CouponRules = {
  type: CouponType;
  percentOff: number | null;
  amountOffCents: number | null;
  minSubtotalCents: number;
  startsAt: Date | null;
  endsAt: Date | null;
  maxRedemptions: number | null;
  redemptionCount: number;
  isActive: boolean;
};

/** Why a code cannot be used right now, or null when it can. Per-customer limits are checked at checkout. */
export function couponProblem(coupon: CouponRules, subtotalCents: number, now: Date): string | null {
  // Codes that are switched off or not started look the same as codes that do not exist.
  if (!coupon.isActive || (coupon.startsAt && coupon.startsAt > now)) return "This code isn’t valid.";
  if (coupon.endsAt && coupon.endsAt <= now) return "This code has expired.";
  if (coupon.maxRedemptions !== null && coupon.redemptionCount >= coupon.maxRedemptions) {
    return "This code has been fully used.";
  }
  if (subtotalCents < coupon.minSubtotalCents) {
    return `This code needs a subtotal of at least ${formatMoney(coupon.minSubtotalCents)}.`;
  }
  return null;
}

/** Never more than the subtotal. Percentages round to the nearest cent. */
export function discountCents(coupon: CouponRules, subtotalCents: number): number {
  const amount =
    coupon.type === "PERCENT"
      ? Math.floor((subtotalCents * (coupon.percentOff ?? 0) + 50) / 100)
      : (coupon.amountOffCents ?? 0);
  return Math.min(amount, subtotalCents);
}
