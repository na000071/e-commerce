import { afterAll, beforeAll, expect, test } from "vitest";
import { db } from "@/server/db";
import { seedSampleOffers } from "../../../prisma/sample-offers";
import { eraseEverything } from "../../../tests/support/database";
import { quoteShipping } from "./shipping";

beforeAll(async () => {
  await eraseEverything(db);
  await seedSampleOffers(db);
});
afterAll(() => db.$disconnect());

const prices = async (...args: Parameters<typeof quoteShipping>) =>
  (await quoteShipping(...args)).map((quote) => quote.priceCents);

test("options are cheapest first, and free delivery starts exactly at its threshold", async () => {
  expect(await prices("CA", "ON", 9999)).toEqual([1000, 2500]);
  expect(await prices("CA", "ON", 10000)).toEqual([0, 2500]);
});

test("a zone naming the region replaces the country-wide one", async () => {
  expect(await prices("CA", "NU", 50000)).toEqual([3000]);
});

test("places without a zone have no options, and switched-off rates are hidden", async () => {
  expect(await prices("US", "NY", 5000)).toEqual([]);
  await db.shippingRate.updateMany({ where: { priceCents: 1000 }, data: { isActive: false } });
  expect(await prices("CA", "ON", 5000)).toEqual([2500]);
});
