import type { PrismaClient } from "../src/generated/prisma/client";

/**
 * [PLACEHOLDER] SAMPLE delivery rates and discount codes, for this computer only.
 * The real ones are business decisions and are added in the admin area.
 */
export async function seedSampleOffers(db: PrismaClient): Promise<void> {
  if (!(await db.shippingZone.count())) {
    await db.shippingZone.create({
      data: {
        name: "Canada",
        countryCode: "CA",
        rates: {
          create: [
            { name: "Sample standard delivery", priceCents: 1000, freeOverCents: 10000, minDays: 3, maxDays: 8, position: 0 },
            { name: "Sample express delivery", priceCents: 2500, minDays: 1, maxDays: 3, position: 1 },
          ],
        },
      },
    });
    await db.shippingZone.create({
      data: {
        name: "Territories",
        countryCode: "CA",
        regions: ["YT", "NT", "NU"],
        rates: { create: [{ name: "Sample northern delivery", priceCents: 3000, minDays: 7, maxDays: 21 }] },
      },
    });
  }
  await db.coupon.createMany({
    data: [
      { code: "SAMPLE10", type: "PERCENT", percentOff: 10 },
      { code: "SAMPLE5", type: "FIXED_AMOUNT", amountOffCents: 500, minSubtotalCents: 4000 },
    ],
    skipDuplicates: true,
  });
}
