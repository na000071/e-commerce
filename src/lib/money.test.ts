import { describe, expect, test } from "vitest";
import { formatMoney } from "./money";

describe("formatMoney", () => {
  test.each([
    [0, "$0.00"],
    [5, "$0.05"],
    [2499, "$24.99"],
    [123456, "$1,234.56"],
    [-500, "-$5.00"],
  ])("formats %i cents as %s", (cents, expected) => {
    expect(formatMoney(cents)).toBe(expected);
  });

  test.each([24.99, Number.NaN, Number.POSITIVE_INFINITY])("rejects %d", (value) => {
    expect(() => formatMoney(value)).toThrow(RangeError);
  });
});
