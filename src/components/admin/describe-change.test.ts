import { expect, test } from "vitest";
import { describeChange } from "./describe-change";

test("recorded changes read as plain words", () => {
  expect(describeChange({ to: "ADMIN", from: "CUSTOMER" })).toBe("CUSTOMER to ADMIN");
  expect(describeChange({ amountCents: 500, reason: "" })).toBe("amount: $5.00, reason: none");
  expect(describeChange({ code: "SPRING", percentOff: 25, amountOffCents: null, isActive: false })).toBe(
    "code: SPRING, percent off: 25, is active: no",
  );
  expect(describeChange({ regions: ["QC", "ON"], rates: [] })).toBe("regions: QC; ON, rates: none");
  const prices = [
    { sku: "A", from: 1250, to: 1250 },
    { sku: "B", from: 2000, to: 2100 },
    { sku: "C", from: null, to: 300 },
  ];
  expect(describeChange({ status: { from: "DRAFT", to: "ACTIVE" }, prices })).toBe(
    "status: DRAFT to ACTIVE, prices: B $20.00 to $21.00; C $3.00",
  );
  expect(describeChange({ status: { from: "ACTIVE", to: "ACTIVE" }, prices: prices.slice(0, 1) })).toBe(
    "prices: unchanged",
  );
});
