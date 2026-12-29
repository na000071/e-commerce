import "server-only";
import { db } from "@/server/db";

export type ShippingQuote = {
  id: string;
  name: string;
  priceCents: number;
  minDays: number | null;
  maxDays: number | null;
};

/** Delivery options for an address, cheapest first. A zone naming the region beats a whole-country zone. */
export async function quoteShipping(
  countryCode: string,
  region: string,
  /** Order value after discounts, which decides free delivery. */
  orderCents: number,
): Promise<ShippingQuote[]> {
  const zones = await db.shippingZone.findMany({
    where: { countryCode, OR: [{ regions: { has: region } }, { regions: { isEmpty: true } }] },
    include: { rates: { where: { isActive: true } } },
    orderBy: { id: "asc" },
  });
  const zone = zones.find(({ regions }) => regions.includes(region)) ?? zones[0];

  return (zone?.rates ?? [])
    .map(({ id, name, priceCents, freeOverCents, minDays, maxDays }) => ({
      id,
      name,
      priceCents: freeOverCents !== null && orderCents >= freeOverCents ? 0 : priceCents,
      minDays,
      maxDays,
    }))
    .sort((a, b) => a.priceCents - b.priceCents || a.name.localeCompare(b.name));
}
