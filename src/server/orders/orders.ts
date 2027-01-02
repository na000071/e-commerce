import "server-only";
import type { CheckoutStatus, Prisma } from "@/generated/prisma/client";
import { startedBy, type CartOwner } from "@/server/cart/cart";
import { db } from "@/server/db";

/** What customers can see of their orders. Every query includes the owner. */

const details = {
  number: true,
  status: true,
  createdAt: true,
  email: true,
  subtotalCents: true,
  discountCents: true,
  shippingCents: true,
  taxCents: true,
  totalCents: true,
  couponCode: true,
  shippingMethod: true,
  shipFullName: true,
  shipLine1: true,
  shipLine2: true,
  shipCity: true,
  shipRegion: true,
  shipPostalCode: true,
  shipPhone: true,
  items: {
    select: { id: true, productName: true, variantName: true, quantity: true, unitPriceCents: true, totalCents: true },
    orderBy: [{ productName: "asc" }, { variantName: "asc" }],
  },
  shipments: { select: { carrier: true, trackingNumber: true }, orderBy: { shippedAt: "asc" } },
  payments: {
    select: {
      refunds: { where: { status: { in: ["SUCCEEDED", "PENDING"] } }, select: { amountCents: true } },
    },
  },
} satisfies Prisma.OrderSelect;

export type OrderDetails = Prisma.OrderGetPayload<{ select: typeof details }>;

const summary = { number: true, status: true, createdAt: true, totalCents: true } satisfies Prisma.OrderSelect;

export const ordersPerPage = 20;

export async function listOrders(userId: string, page: number) {
  const [orders, count] = await Promise.all([
    db.order.findMany({
      where: { userId },
      select: summary,
      orderBy: { number: "desc" },
      skip: (page - 1) * ordersPerPage,
      take: ordersPerPage,
    }),
    db.order.count({ where: { userId } }),
  ]);
  return { orders, pageCount: Math.max(1, Math.ceil(count / ordersPerPage)) };
}

export function getOrder(userId: string, number: number): Promise<OrderDetails | null> {
  return db.order.findFirst({ where: { number, userId }, select: details });
}

/** For the page customers return to from Stripe. Null unless this browser or account started it. */
export function getCheckoutResult(
  owner: CartOwner,
  attemptId: string,
): Promise<{ status: CheckoutStatus; order: OrderDetails | null } | null> {
  return db.checkoutAttempt.findFirst({
    where: { id: attemptId, ...startedBy(owner) },
    select: { status: true, order: { select: details } },
  });
}
