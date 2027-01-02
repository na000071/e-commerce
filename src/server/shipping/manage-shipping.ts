import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { provinces } from "@/lib/canada";
import { shippingZoneInput, type ShippingZoneInput } from "@/lib/shipping-input";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { audit, save } from "@/server/change";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import { parseInput } from "@/server/validation";

/** Where the shop delivers and for how much. Orders keep their own copy, so changes never affect them. */

const rates = { orderBy: [{ position: "asc" }, { id: "asc" }] } satisfies Prisma.ShippingZone$ratesArgs;

/** Also says which provinces cannot order, so a gap is noticed. */
export async function listZones(actor: Actor | null) {
  requireAdmin(actor);
  const zones = await db.shippingZone.findMany({
    where: { countryCode: "CA" },
    include: { rates },
    orderBy: { id: "asc" },
  });
  const everywhere = zones.find(({ regions }) => !regions.length);
  const withoutDelivery = provinces.filter(({ code }) => {
    const zone = zones.find(({ regions }) => regions.includes(code)) ?? everywhere;
    return !zone?.rates.some(({ isActive }) => isActive);
  });
  return { zones, withoutDelivery };
}

export async function getZone(actor: Actor | null, id: string) {
  requireAdmin(actor);
  return db.shippingZone.findUnique({ where: { id }, include: { rates } });
}

/** Creates an area, or replaces the one given with its methods. Returns its id. */
export async function saveZone(actor: Actor | null, id: string | null, input: ShippingZoneInput): Promise<string> {
  requireAdmin(actor);
  const { rates: newRates, name, regions } = parseInput(shippingZoneInput, input);
  return save(async (tx) => {
    // One change at a time, so two areas can never both claim a province.
    await tx.$queryRaw`SELECT 1 FROM "ShippingZone" ORDER BY "id" FOR UPDATE`;
    const others = await tx.shippingZone.findMany({ where: { countryCode: "CA", ...(id && { id: { not: id } }) } });
    const taken = others.find((other) =>
      regions.length ? regions.some((region) => other.regions.includes(region)) : !other.regions.length,
    );
    if (taken) {
      const what = regions.length ? "One of these provinces is" : "The rest of Canada is";
      throw new AppError("CONFLICT", "Some details need correcting.", { regions: `${what} already covered by “${taken.name}”.` });
    }

    const zone = id
      ? await tx.shippingZone.update({ where: { id }, data: { name, regions } })
      : await tx.shippingZone.create({ data: { name, regions, countryCode: "CA" } });
    const keptIds = newRates.flatMap((rate) => rate.id ?? []);
    await tx.shippingRate.deleteMany({ where: { zoneId: zone.id, id: { notIn: keptIds } } });
    for (const [position, { id: rateId, ...rate }] of newRates.entries()) {
      // Naming the area as well means a rate of another area can never be changed from here.
      if (rateId) await tx.shippingRate.update({ where: { id: rateId, zoneId: zone.id }, data: { ...rate, position } });
      else await tx.shippingRate.create({ data: { ...rate, position, zoneId: zone.id } });
    }
    await audit(tx, actor, id ? "shipping.update" : "shipping.create", "ShippingZone", zone.id, {
      name,
      regions,
      rates: newRates.map((rate) => ({ name: rate.name, priceCents: rate.priceCents, freeOverCents: rate.freeOverCents })),
    });
    return zone.id;
  });
}

export async function deleteZone(actor: Actor | null, id: string): Promise<void> {
  requireAdmin(actor);
  await save(async (tx) => {
    const { name } = await tx.shippingZone.delete({ where: { id } });
    await audit(tx, actor, "shipping.delete", "ShippingZone", id, { name });
  });
}
