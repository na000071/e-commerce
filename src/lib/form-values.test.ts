import { expect, test } from "vitest";
import { cents, optional, rowCount, toPriceField, wholeNumber } from "./form-values";
import { addDays, shopDay, startOfShopDay } from "./shop-time";
import { toSlug } from "./slug";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

test.each([
  ["18.50", 1850],
  ["18.5", 1850],
  ["18", 1800],
  ["$1,234.05", 123405],
  ["0", 0],
  ["0.07", 7],
])("reads the price %s", (price, expected) => expect(cents(form({ price }), "price")).toBe(expected));

test.each(["", "12,50", "1,23", "-5", "18.505", "abc", "1e3", "٣"])("refuses the price “%s” instead of guessing", (price) =>
  expect(cents(form({ price }), "price")).toBeNaN(),
);

test("reads whole numbers, empty fields and numbered rows", () => {
  const values = form({ a: "-2", b: "1.5", c: " ", "sizes.0.name": "x", "sizes.2.name": "y", "sizesX.9.name": "z" });
  expect(wholeNumber(values, "a")).toBe(-2);
  expect(wholeNumber(values, "b")).toBeNaN();
  expect(optional(values, "c", cents)).toBeNull();
  expect(rowCount(values, "sizes")).toBe(3);
  expect(rowCount(values, "none")).toBe(0);
  expect(toPriceField(1850)).toBe("18.50");
});

test("days follow Toronto, including when the clocks change", () => {
  expect(startOfShopDay("2027-01-15").toISOString()).toBe("2027-01-15T05:00:00.000Z");
  expect(startOfShopDay("2027-07-15").toISOString()).toBe("2027-07-15T04:00:00.000Z");
  // The clocks go forward on 14 March 2027 and back on 7 November 2027, both after midnight.
  expect(startOfShopDay("2027-03-14").toISOString()).toBe("2027-03-14T05:00:00.000Z");
  expect(startOfShopDay("2027-03-15").toISOString()).toBe("2027-03-15T04:00:00.000Z");
  expect(startOfShopDay("2027-11-08").toISOString()).toBe("2027-11-08T05:00:00.000Z");
  expect(shopDay(new Date("2027-01-15T04:59:59Z"))).toBe("2027-01-14");
  expect(shopDay(new Date("2027-01-15T05:00:00Z"))).toBe("2027-01-15");
  expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
});

test("names become web addresses", () => {
  expect(toSlug("Crème à l’argan (200 ml)")).toBe("creme-a-l-argan-200-ml");
  expect(toSlug("!!!")).toBe("");
});
