import "server-only";
import { site } from "@/content/site";
import { env } from "@/env";
import { formatMoney } from "@/lib/money";
import { db } from "@/server/db";
import { canSendEmail, sendEmail, type Email } from "./send-email";
import { reportError } from "@/server/report-error";

/** Leaves out the address, which the customer typed: see the rule about emails in docs/conventions.md. */
/** The order is already safe, so a failed email is reported instead of undoing anything. Returns whether it was sent. */
async function send(description: string, write: () => Promise<Email | null>): Promise<boolean> {
  if (!canSendEmail) return false;
  try {
    const email = await write();
    if (!email) return false;
    await sendEmail(email);
    return true;
  } catch (error) {
    reportError(`Could not send the ${description}`, error);
    return false;
  }
}

/** Guests have no account page to link to. */
const orderLink = (order: { userId: string | null; number: number }) =>
  order.userId ? `\n\nSee your order: ${new URL(`/account/orders/${order.number}`, env.SITE_URL).href}` : "";

/** The customer's confirmation, and the shop's alert. */
export async function sendOrderEmails(orderId: string): Promise<void> {
  await send(`confirmation for order ${orderId}`, async () => {
    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: { orderBy: { productName: "asc" } } },
    });
    const items = order.items.map(
      ({ quantity, productName, variantName, totalCents }) =>
        `${quantity} x ${productName}${variantName && `, ${variantName}`}: ${formatMoney(totalCents)}`,
    );
    const totals = [
      `Subtotal: ${formatMoney(order.subtotalCents)}`,
      ...(order.discountCents ? [`Discount: ${formatMoney(-order.discountCents)}`] : []),
      `${order.shippingMethod}: ${order.shippingCents ? formatMoney(order.shippingCents) : "Free"}`,
      `Tax: ${formatMoney(order.taxCents)}`,
      `Total paid: ${formatMoney(order.totalCents)} CAD`,
    ];
    return {
      to: order.email,
      subject: `Your ${site.name} order ${order.number}`,
      text: `Thank you. Your payment is complete and we have your order.

Order ${order.number}

${items.join("\n")}

${totals.join("\n")}${orderLink(order)}`,
    };
  });

  await send(`alert for order ${orderId}`, async () => {
    if (!env.SHOP_ALERT_EMAIL) return null;
    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: { select: { quantity: true } } },
    });
    const count = order.items.reduce((sum, { quantity }) => sum + quantity, 0);
    return {
      to: env.SHOP_ALERT_EMAIL,
      subject: `New order ${order.number}: ${formatMoney(order.totalCents)}`,
      text: `A new order is paid and ready to prepare.

Order ${order.number}: ${count} ${count === 1 ? "item" : "items"}, ${formatMoney(order.totalCents)} CAD

Open it: ${new URL(`/admin/orders/${order.number}`, env.SITE_URL).href}`,
    };
  });
}

export function sendShippingNotice(orderId: string): Promise<boolean> {
  return send(`shipping notice for order ${orderId}`, async () => {
    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { shipments: { orderBy: { shippedAt: "desc" }, take: 1 } },
    });
    const shipment = order.shipments[0];
    if (!shipment) return null;
    return {
      to: order.email,
      subject: `Your ${site.name} order ${order.number} is on its way`,
      text: `Your order ${order.number} is on its way.

Delivered by: ${shipment.carrier}${shipment.trackingNumber ? `\nTracking number: ${shipment.trackingNumber}` : ""}${orderLink(order)}`,
    };
  });
}

export function sendOrderCancelled(orderId: string): Promise<boolean> {
  return send(`cancellation notice for order ${orderId}`, async () => {
    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    return {
      to: order.email,
      subject: `Your ${site.name} order ${order.number} is cancelled`,
      text: `Your order ${order.number} is cancelled and will not be sent.${orderLink(order)}`,
    };
  });
}

/** Also sent for refunds made in Stripe itself. */
export function sendRefundNotice(refundId: string): Promise<boolean> {
  return send(`refund notice ${refundId}`, async () => {
    const { amountCents, payment } = await db.refund.findUniqueOrThrow({
      where: { id: refundId },
      include: { payment: { include: { order: true } } },
    });
    const { order } = payment;
    return {
      to: order.email,
      subject: `A refund for your ${site.name} order ${order.number}`,
      text: `We have refunded ${formatMoney(amountCents)} CAD for your order ${order.number}. It goes back to the way you paid. Your bank decides how long it takes to appear.${orderLink(order)}`,
    };
  });
}
