import "server-only";
import { addDays, shopDay, shopTimeZone, startOfShopDay } from "@/lib/shop-time";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { listStock } from "@/server/catalog/browse-catalog";
import { db } from "@/server/db";

export const salesPeriods = [7, 30, 90] as const;
export type SalesPeriod = (typeof salesPeriods)[number];

export type SalesBar = { firstDay: string; lastDay: string; orders: number; cents: number };

/**
 * Sales are what customers paid for items, after discounts and before delivery and tax. They count
 * on the day of the order, and refunds are shown apart on the day they were made.
 */
export async function getSalesReport(actor: Actor | null, days: SalesPeriod, now = new Date()) {
  requireAdmin(actor);
  const today = shopDay(now);
  const firstDay = addDays(today, 1 - days);
  const since = startOfShopDay(firstDay);
  const before = startOfShopDay(addDays(firstDay, -days));

  const [rows, previous, items, refunds, best] = await Promise.all([
    db.$queryRaw<{ day: string; orders: number; cents: number }[]>`
      SELECT to_char("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${shopTimeZone}, 'YYYY-MM-DD') AS day,
             count(*)::int AS orders, sum("subtotalCents" - "discountCents")::float8 AS cents
      FROM "Order" WHERE "createdAt" >= ${since} GROUP BY 1`,
    db.order.aggregate({
      where: { createdAt: { gte: before, lt: since } },
      _sum: { subtotalCents: true, discountCents: true },
    }),
    db.orderItem.aggregate({ where: { order: { createdAt: { gte: since } } }, _sum: { quantity: true } }),
    db.refund.aggregate({
      where: { createdAt: { gte: since }, status: { in: ["SUCCEEDED", "PENDING"] } },
      _sum: { amountCents: true },
    }),
    db.$queryRaw<{ id: string; name: string; units: number; cents: number }[]>`
      SELECT p."id", p."name", sum(i."quantity")::int AS units, sum(i."totalCents")::float8 AS cents
      FROM "OrderItem" i
      JOIN "Order" o ON o."id" = i."orderId"
      JOIN "ProductVariant" v ON v."id" = i."variantId"
      JOIN "Product" p ON p."id" = v."productId"
      WHERE o."createdAt" >= ${since}
      GROUP BY p."id", p."name" ORDER BY units DESC, cents DESC, p."id" LIMIT 5`,
  ]);

  const byDay = new Map(rows.map((row) => [row.day, row]));
  // Ninety thin bars are hard to read, so that period is shown by week.
  const step = days === 90 ? 7 : 1;
  const bars: SalesBar[] = [];
  for (let last = days - 1; last >= 0; last -= step) {
    const start = Math.max(0, last - step + 1);
    const bar = { firstDay: addDays(firstDay, start), lastDay: addDays(firstDay, last), orders: 0, cents: 0 };
    for (let offset = start; offset <= last; offset++) {
      const row = byDay.get(addDays(firstDay, offset));
      bar.orders += row?.orders ?? 0;
      bar.cents += row?.cents ?? 0;
    }
    bars.unshift(bar);
  }

  return {
    bars,
    best,
    orders: bars.reduce((sum, bar) => sum + bar.orders, 0),
    salesCents: bars.reduce((sum, bar) => sum + bar.cents, 0),
    previousSalesCents: (previous._sum.subtotalCents ?? 0) - (previous._sum.discountCents ?? 0),
    itemsSold: items._sum.quantity ?? 0,
    refundedCents: refunds._sum.amountCents ?? 0,
  };
}

/** What is waiting for someone to act. */
export async function getToDo(actor: Actor | null) {
  requireAdmin(actor);
  const [received, preparing, pendingReviews, lowStock] = await Promise.all([
    db.order.count({ where: { status: "PAID" } }),
    db.order.count({ where: { status: "PROCESSING" } }),
    db.review.count({ where: { status: "PENDING" } }),
    listStock(actor, true),
  ]);
  return { received, preparing, pendingReviews, lowStock: lowStock.length };
}
