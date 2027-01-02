import { describe, expect, test } from "vitest";
import { couponProblem, discountCents, type CouponRules } from "./discounts";

const now = new Date("2026-06-15T12:00:00Z");
const coupon = (changes: Partial<CouponRules> = {}): CouponRules => ({
  type: "PERCENT",
  percentOff: 10,
  amountOffCents: null,
  minSubtotalCents: 0,
  startsAt: null,
  endsAt: null,
  maxRedemptions: null,
  redemptionCount: 0,
  isActive: true,
  ...changes,
});
const fixed = (amountOffCents: number) => coupon({ type: "FIXED_AMOUNT", percentOff: null, amountOffCents });

describe("discountCents", () => {
  test.each([
    [coupon(), 10000, 1000],
    [coupon({ percentOff: 15 }), 1999, 300], // 299.85
    [coupon({ percentOff: 33 }), 101, 33], // 33.33
    [coupon({ percentOff: 50 }), 1, 1], // 0.5
    [coupon({ percentOff: 100 }), 1234, 1234],
    [coupon(), 0, 0],
    [fixed(500), 4000, 500],
    [fixed(500), 300, 300],
  ])("case %#: gives a whole-cent discount within the subtotal", (rules, subtotal, expected) => {
    expect(discountCents(rules, subtotal)).toBe(expected);
  });
});

describe("couponProblem", () => {
  test("accepts a usable code, including on its exact limits", () => {
    expect(couponProblem(coupon(), 1000, now)).toBeNull();
    expect(couponProblem(coupon({ startsAt: now, minSubtotalCents: 1000 }), 1000, now)).toBeNull();
    expect(couponProblem(coupon({ maxRedemptions: 5, redemptionCount: 4 }), 1000, now)).toBeNull();
  });

  test.each([
    [{ isActive: false }, "isn’t valid"],
    [{ startsAt: new Date("2026-06-16") }, "isn’t valid"],
    [{ endsAt: now }, "expired"],
    [{ maxRedemptions: 5, redemptionCount: 5 }, "fully used"],
    [{ minSubtotalCents: 1001 }, "$10.01"],
  ])("explains why %j cannot be used", (changes, reason) => {
    expect(couponProblem(coupon(changes), 1000, now)).toContain(reason);
  });
});
