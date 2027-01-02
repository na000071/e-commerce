import "server-only";
import type { OrderStatus, Prisma } from "@/generated/prisma/client";
import { shipmentInput, type ShipmentInput } from "@/lib/order-input";
import { requireAdmin, type Actor } from "@/server/auth/actor";
import { audit, containing, pageOf, pagesFor, save, type Transaction } from "@/server/change";
import { createRefund, refundedCents } from "@/server/checkout/refunds";
import { db } from "@/server/db";
import { sendOrderCancelled, sendShippingNotice } from "@/server/email/order-emails";
import { AppError } from "@/server/errors";
import { parseInput } from "@/server/validation";

/**
 * An order moves forward only: received, being prepared, on its way, delivered. It can be cancelled
 * until it is sent. Each step locks the order, so two administrators cannot take different ones.
 */

const perPage = 25;

export async function listAllOrders(
  actor: Actor | null,
  { search, status, page }: { search: string; status?: OrderStatus; page: number },
) {
  requireAdmin(actor);
  const contains = containing(search);
  const where: Prisma.OrderWhereInput = {
    status,
    ...(search && {
      OR: [
        { email: contains },
        { shipFullName: contains },
        ...(/^\d{1,9}$/.test(search) ? [{ number: Number(search) }] : []),
      ],
    }),
  };
  const [orders, count] = await Promise.all([
    db.order.findMany({
      where,
      include: { payments: { select: { status: true } } },
      orderBy: { number: "desc" },
      ...pageOf(page, perPage),
    }),
    db.order.count({ where }),
  ]);
  return { orders, pageCount: pagesFor(count, perPage) };
}

export async function getOrderForStaff(actor: Actor | null, number: number) {
  requireAdmin(actor);
  const order = await db.order.findUnique({
    where: { number },
    include: {
      items: { orderBy: [{ productName: "asc" }, { variantName: "asc" }] },
      payments: { include: { refunds: { orderBy: { createdAt: "asc" } } } },
      shipments: { orderBy: { shippedAt: "asc" } },
    },
  });
  if (!order) return null;
  const payment = order.payments[0];
  const refunded = refundedCents(payment?.refunds ?? []);
  return { ...order, refundedCents: refunded, refundableCents: (payment?.amountCents ?? 0) - refunded };
}

async function lockOrder(tx: Transaction, id: string, allowed: OrderStatus[]) {
  await tx.$queryRaw`SELECT 1 FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
  const order = await tx.order.findUnique({
    where: { id },
    include: { items: true, payments: { include: { refunds: true } } },
  });
  if (!order) throw new AppError("NOT_FOUND", "That order no longer exists.");
  if (!allowed.includes(order.status)) {
    throw new AppError("CONFLICT", "This order has changed since you opened it. Please check it again.");
  }
  return order;
}

async function setStatus(tx: Transaction, actor: Actor, id: string, from: OrderStatus, to: OrderStatus) {
  await tx.order.update({ where: { id }, data: { status: to } });
  await audit(tx, actor, "order.status", "Order", id, { from, to });
}

export async function startPreparing(actor: Actor | null, id: string): Promise<void> {
  requireAdmin(actor);
  await save(async (tx) => {
    const { status } = await lockOrder(tx, id, ["PAID"]);
    await setStatus(tx, actor, id, status, "PROCESSING");
  });
}

/** Returns whether the customer was emailed. */
export async function shipOrder(actor: Actor | null, id: string, input: ShipmentInput): Promise<boolean> {
  requireAdmin(actor);
  const shipment = parseInput(shipmentInput, input);
  await save(async (tx) => {
    const { status, payments } = await lockOrder(tx, id, ["PAID", "PROCESSING"]);
    if (payments.some((payment) => payment.status === "REFUNDED")) {
      throw new AppError("CONFLICT", "This order was fully refunded. Cancel it instead of sending it.");
    }
    await tx.shipment.create({ data: { ...shipment, orderId: id } });
    await setStatus(tx, actor, id, status, "SHIPPED");
  });
  return sendShippingNotice(id);
}

/** For a mistyped tracking number. Emails the customer again and returns whether that worked. */
export async function correctShipment(actor: Actor | null, id: string, input: ShipmentInput): Promise<boolean> {
  requireAdmin(actor);
  const shipment = parseInput(shipmentInput, input);
  await save(async (tx) => {
    await lockOrder(tx, id, ["SHIPPED"]);
    await tx.shipment.updateMany({ where: { orderId: id }, data: shipment });
    await audit(tx, actor, "order.shipment", "Order", id, shipment);
  });
  return sendShippingNotice(id);
}

export async function markDelivered(actor: Actor | null, id: string): Promise<void> {
  requireAdmin(actor);
  await save(async (tx) => {
    const { status } = await lockOrder(tx, id, ["SHIPPED"]);
    await tx.shipment.updateMany({ where: { orderId: id, deliveredAt: null }, data: { deliveredAt: new Date() } });
    await setStatus(tx, actor, id, status, "DELIVERED");
  });
}

/** Refunds whatever is left, and returns the items to stock if asked. Returns whether the customer was emailed. */
export async function cancelOrder(actor: Actor | null, id: string, returnToStock: boolean): Promise<boolean> {
  requireAdmin(actor);
  await db.$transaction(
    async (tx) => {
      const order = await lockOrder(tx, id, ["PAID", "PROCESSING"]);
      for (const payment of order.payments) {
        const left = payment.amountCents - refundedCents(payment.refunds);
        // First, so a refusal from Stripe leaves the order as it was.
        if (left > 0) await createRefund(actor, payment, left, "Order cancelled", `cancel-${payment.id}-${left}`);
      }
      if (returnToStock) {
        // Always in the same order, like checkout, so the two cannot block each other.
        for (const { variantId, quantity } of order.items.toSorted((a, b) => (a.variantId < b.variantId ? -1 : 1))) {
          await tx.inventory.update({ where: { variantId }, data: { onHand: { increment: quantity } } });
          await tx.inventoryMovement.create({
            data: { variantId, delta: quantity, reason: "RETURN", note: "Order cancelled", orderId: id, actorId: actor.id },
          });
        }
      }
      await setStatus(tx, actor, id, order.status, "CANCELLED");
    },
    { maxWait: 10_000, timeout: 130_000 },
  );
  return sendOrderCancelled(id);
}
