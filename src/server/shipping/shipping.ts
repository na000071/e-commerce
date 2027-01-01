import "server-only";
import type { ShippingRate, ShippingZone } from "@/generated/prisma/client";
import { provinces } from "@/lib/canada";
import { db } from "@/server/db";

export type ShippingQuote = {
  id: string;
  name: string;
  priceCents: number;
  minDays: number | null;
  maxDays: number | null;
};

type Zone = ShippingZone & { rates: ShippingRate[] };

function findZones(countryCode: string): Promise<Zone[]> {
  return db.shippingZone.findMany({
    where: { countryCode },
    include: { rates: { where: { isActive: true } } },
    orderBy: { id: "asc" },
  });
}

/** Cheapest first. A zone naming the region beats a whole-country zone. */
function quote(zones: Zone[], region: string, orderCents: number): ShippingQuote[] {
  const zone =
    zones.find(({ regions }) => regions.includes(region)) ?? zones.find(({ regions }) => !regions.length);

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

/** Delivery options for an address. The order value after discounts decides free delivery. */
export async function quoteShipping(
  countryCode: string,
  region: string,
  orderCents: number,
): Promise<ShippingQuote[]> {
  return quote(await findZones(countryCode), region, orderCents);
}

/** Options for every province, so checkout can show them as soon as one is chosen. */
export async function quoteAllProvinces(orderCents: number): Promise<Record<string, ShippingQuote[]>> {
  const zones = await findZones("CA");
  return Object.fromEntries(provinces.map(({ code }) => [code, quote(zones, code, orderCents)]));
}
