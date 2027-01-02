import "server-only";
import { couponInput, type CouponInput } from "@/lib/coupon-input";
import { addDays, startOfShopDay } from "@/lib/shop-time";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { audit, save } from "@/server/change";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import { parseInput } from "@/server/validation";

/** Discount codes for administrators. */

export async function listCoupons(actor: Actor | null) {
  requireAdmin(actor);
  return db.coupon.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "desc" }] });
}

export async function getCoupon(actor: Actor | null, id: string) {
  requireAdmin(actor);
  return db.coupon.findUnique({ where: { id } });
}

/** Creates a code, or changes the one given. Returns its id. */
export async function saveCoupon(actor: Actor | null, id: string | null, input: CouponInput): Promise<string> {
  requireAdmin(actor);
  const { firstDay, lastDay, percentOff, amountOffCents, ...rest } = parseInput(couponInput, input);
  const data = {
    ...rest,
    percentOff: rest.type === "PERCENT" ? percentOff : null,
    amountOffCents: rest.type === "FIXED_AMOUNT" ? amountOffCents : null,
    startsAt: firstDay && startOfShopDay(firstDay),
    endsAt: lastDay && startOfShopDay(addDays(lastDay, 1)),
  };
  return save(async (tx) => {
    if (id) {
      await tx.$queryRaw`SELECT 1 FROM "Coupon" WHERE "id" = ${id} FOR UPDATE`;
      const { redemptionCount } = await tx.coupon.findUniqueOrThrow({ where: { id } });
      if (data.maxRedemptions !== null && data.maxRedemptions < redemptionCount) {
        throw new AppError("CONFLICT", "Some details need correcting.", {
          maxRedemptions: `This code was already used ${redemptionCount} times.`,
        });
      }
    }
    const coupon = id
      ? await tx.coupon.update({ where: { id }, data })
      : await tx.coupon.create({ data });
    await audit(tx, actor, id ? "coupon.update" : "coupon.create", "Coupon", coupon.id, {
      code: coupon.code,
      type: coupon.type,
      percentOff: coupon.percentOff,
      amountOffCents: coupon.amountOffCents,
      isActive: coupon.isActive,
    });
    return coupon.id;
  });
}

/** Used codes are kept for the records and can only be switched off. */
export async function deleteCoupon(actor: Actor | null, id: string): Promise<void> {
  requireAdmin(actor);
  await save(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Coupon" WHERE "id" = ${id} FOR UPDATE`;
    const used =
      (await tx.couponRedemption.count({ where: { couponId: id } })) +
      (await tx.checkoutAttempt.count({ where: { couponId: id, status: "OPEN" } }));
    if (used) throw new AppError("CONFLICT", "This code has been used. Switch it off instead.");
    const { code } = await tx.coupon.delete({ where: { id } });
    await audit(tx, actor, "coupon.delete", "Coupon", id, { code });
  });
}
